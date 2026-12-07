/**
 * Tests RGPD : consentement au partage de données avec les partenaires
 *
 * Règles vérifiées :
 * - à l'inscription, aucun consentement par défaut (case jamais pré-cochée) ;
 * - seul un vrai "true" vaut accord, et la date du choix est enregistrée ;
 * - l'utilisateur peut retirer (ou donner) son consentement à tout moment.
 */

jest.mock("../models", () => ({
  User: { findOne: jest.fn(), create: jest.fn(), findByPk: jest.fn() },
  RefreshToken: { create: jest.fn() },
}));
jest.mock("../services/emailService", () => ({ sendEmail: jest.fn() }));
jest.mock("bcryptjs", () => ({ hash: jest.fn(async () => "hash"), compare: jest.fn() }));

const { User } = require("../models");
const controller = require("../controllers/authController");

const mockRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  res.cookie = jest.fn(() => res);
  return res;
};

const corpsInscription = {
  nom: "Martin",
  prenom: "Julien",
  email: "julien@test.fr",
  motDePasse: "MotDePasse!2026",
  role: "locataire",
};

beforeEach(() => {
  jest.clearAllMocks();
  User.findOne.mockResolvedValue(null);
  User.create.mockImplementation(async (data) => ({ id: 1, ...data, toJSON() { return { id: 1, ...data }; } }));
});

describe("Inscription : consentement au partage de données", () => {
  test("sans case cochée : aucun consentement enregistré", async () => {
    const res = mockRes();
    await controller.register({ body: corpsInscription }, res);
    expect(res.status).toHaveBeenCalledWith(201);
    const cree = User.create.mock.calls[0][0];
    expect(cree.consentPartage).toBe(false);
    expect(cree.consentPartageDate).toBeNull();
  });

  test("case cochée : consentement et date enregistrés", async () => {
    const res = mockRes();
    await controller.register({ body: { ...corpsInscription, consentPartage: true } }, res);
    const cree = User.create.mock.calls[0][0];
    expect(cree.consentPartage).toBe(true);
    expect(cree.consentPartageDate).toBeInstanceOf(Date);
  });

  test("valeur ambiguë (\"oui\") : pas considérée comme un accord", async () => {
    await controller.register({ body: { ...corpsInscription, consentPartage: "oui" } }, mockRes());
    expect(User.create.mock.calls[0][0].consentPartage).toBe(false);
  });
});

describe("Retrait ou don du consentement (PATCH /auth/consent)", () => {
  test("retrait : consentement à false et date mise à jour", async () => {
    const user = { consentPartage: true, consentPartageDate: null, save: jest.fn() };
    User.findByPk.mockResolvedValue(user);
    const res = mockRes();
    await controller.updateConsent({ user: { id: 1 }, body: { consentPartage: false } }, res);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(user.consentPartage).toBe(false);
    expect(user.consentPartageDate).toBeInstanceOf(Date);
    expect(user.save).toHaveBeenCalled();
  });

  test("accord donné après l'inscription", async () => {
    const user = { consentPartage: false, save: jest.fn() };
    User.findByPk.mockResolvedValue(user);
    const res = mockRes();
    await controller.updateConsent({ user: { id: 1 }, body: { consentPartage: true } }, res);
    expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ consentPartage: true }));
  });

  test("valeur non booléenne : 400", async () => {
    const res = mockRes();
    await controller.updateConsent({ user: { id: 1 }, body: { consentPartage: "oui" } }, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(User.findByPk).not.toHaveBeenCalled();
  });

  test("utilisateur introuvable : 404", async () => {
    User.findByPk.mockResolvedValue(null);
    const res = mockRes();
    await controller.updateConsent({ user: { id: 99 }, body: { consentPartage: true } }, res);
    expect(res.status).toHaveBeenCalledWith(404);
  });
});
