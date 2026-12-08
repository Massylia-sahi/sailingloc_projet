const { DataTypes } = require("sequelize");
const sequelize = require("../config/database");

const User = sequelize.define(
  "User",
  {
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true,
    },
    nom: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    prenom: {
      type: DataTypes.STRING,
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING,
      allowNull: false,
      unique: true,
      validate: {
        isEmail: true,
      },
    },
    // Nullable : un compte créé via "Se connecter avec Google" n'a pas de
    // mot de passe local. Toute tentative de login par mot de passe sur un
    // tel compte doit être rejetée explicitement (voir authController.login).
    motDePasse: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    googleId: {
      type: DataTypes.STRING,
      allowNull: true,
      unique: true,
    },
    role: {
      type: DataTypes.ENUM("locataire", "proprietaire", "admin"),
      defaultValue: "locataire",
    },
    // RGPD : consentement explicite et distinct au partage de données avec
    // des partenaires (assureurs, magasins nautiques, acteurs du secteur).
    // Faux par défaut : aucune case pré-cochée, aucun partage sans accord.
    consentPartage: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    // Date du dernier choix (preuve du consentement ou de son retrait).
    consentPartageDate: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    resetPasswordToken: {
      type: DataTypes.STRING,
      allowNull: true,
    },
    resetPasswordExpires: {
      type: DataTypes.DATE,
      allowNull: true,
    },
  },
  {
    defaultScope: {
      // Sécurité : le hash du mot de passe ne sort JAMAIS par défaut d'une
      // requête User.findAll/findOne/findByPk, même si un contrôleur oublie
      // de l'exclure explicitement. Pour le login (qui a besoin du hash pour
      // bcrypt.compare), utiliser User.unscoped().findOne(...).
      attributes: { exclude: ["motDePasse"] },
    },
  }
);

module.exports = User;