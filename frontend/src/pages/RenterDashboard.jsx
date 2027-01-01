import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api, { openFileInNewTab } from "../services/api";
import { useAuth } from "../hooks/useAuth";
import { resolveImageUrl } from "../utils/assets";
import { boatAltText } from "../utils/boatAlt";
import BoatMark from "../components/BoatMark";
import InlineAlert from "../components/InlineAlert";
import DashboardHeader from "../components/DashboardHeader";

const STATUS_STYLES = {
  en_attente: { label: "En attente", className: "bg-amber-50 text-amber-700" },
  acceptee: { label: "Acceptée — à payer", className: "bg-sky/10 text-sky" },
  confirmee: { label: "Confirmée", className: "bg-green-50 text-green-700" },
  annulee: { label: "Annulée", className: "bg-gray-100 text-gray-500" },
  terminee: { label: "Terminée", className: "bg-gray-100 text-gray-500" },
};

function formatDate(v) {
  return new Date(v).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
}

function StatusBadge({ statut }) {
  const s = STATUS_STYLES[statut] || STATUS_STYLES.en_attente;
  return <span className={`rounded-full px-3 py-1 text-xs font-semibold ${s.className}`}>{s.label}</span>;
}

function ReviewModal({ booking, onClose, onSubmit }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async () => {
    setSaving(true);
    setError("");
    try {
      await api.post("/reviews", { bookingId: booking.id, note: rating, commentaire: comment });
      onSubmit();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'envoi de l'avis.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
        <h3 className="font-heading text-lg font-semibold text-navy">
          Laisser un avis — {booking.Boat?.nom}
        </h3>
        <div className="mt-4 flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)}>
              <svg viewBox="0 0 20 20" className={`h-7 w-7 ${n <= rating ? "text-amber-600" : "text-gray-300"}`} fill="currentColor">
                <path d="M10 1.5 L12.5 7 L18.5 7.7 L14 11.8 L15.2 18 L10 14.8 L4.8 18 L6 11.8 L1.5 7.7 L7.5 7 Z" />
              </svg>
            </button>
          ))}
        </div>
        <textarea
          rows={3}
          placeholder="Parle de ton expérience..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          className="mt-3 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-sky focus:outline-none"
        />
        <InlineAlert message={error} onDismiss={() => setError("")} className="mt-3" />
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="flex-1 rounded-lg bg-navy py-2 text-sm font-semibold text-white hover:bg-navy-light disabled:opacity-50"
          >
            {saving ? "Envoi..." : "Publier l'avis"}
          </button>
          <button type="button" onClick={onClose} className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-600 transition hover:border-navy hover:text-navy">
            Annuler
          </button>
        </div>
      </div>
    </div>
  );
}

export default function RenterDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [bookings, setBookings] = useState([]);
  const [contracts, setContracts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [reviewBooking, setReviewBooking] = useState(null);
  const [contractError, setContractError] = useState("");

  const load = () => {
    setLoading(true);
    Promise.all([
      api.get("/bookings/mes-reservations"),
      api.get("/contracts/my-contracts").catch(() => ({ data: { contracts: [] } })),
    ]).then(([bRes, cRes]) => {
      setBookings(bRes.data.bookings || []);
      setContracts(cRes.data.contracts || []);
    }).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // Ouvre l'onglet AVANT l'appel réseau : sinon le délai de l'await casse le
  // lien avec le geste utilisateur et les navigateurs bloquent le popup.
  //
  // Pas de "noopener"/"noreferrer" ici : ces deux flags font que
  // window.open() renvoie null (vérifié) — impossible ensuite de rediriger
  // l'onglet vers le fichier via tab.location.href, qui échouait donc
  // silencieusement (onglet ouvert mais qui restait vide pour toujours).
  // Sans risque ici : l'onglet n'est redirigé que vers une URL Cloudinary
  // que NOUS générons, jamais vers un contenu fourni par l'utilisateur.
  const downloadContract = async (contractId) => {
    setContractError("");
    const tab = window.open("", "_blank");
    try {
      await openFileInNewTab(tab, `/contracts/${contractId}/file`);
    } catch {
      tab?.close();
      setContractError("Contrat non disponible pour l'instant.");
    }
  };

  // Navigue d'abord, déconnecte ensuite : sinon setUser(null) fait re-rendre
  // ProtectedRoute (encore monté sur /mon-compte à ce moment-là) avant que ce
  // navigate("/") ait fini de s'appliquer, et son propre <Navigate to="/login">
  // gagne la course — l'utilisateur atterrissait sur /login au lieu de /.
  const handleLogout = async () => { navigate("/", { replace: true }); await logout(); };

  return (
    <div className="mx-auto max-w-3xl space-y-8 px-6 py-12">
      {reviewBooking && (
        <ReviewModal
          booking={reviewBooking}
          onClose={() => setReviewBooking(null)}
          onSubmit={() => { setReviewBooking(null); load(); }}
        />
      )}

      <DashboardHeader
        name={user?.prenom}
        subtitle={`Locataire · ${user?.email}`}
        onLogout={handleLogout}
      />

      <InlineAlert message={contractError} onDismiss={() => setContractError("")} />

      <div>
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-sky">
          <span className="h-px w-6 bg-current" />Suivi
        </span>
        <h2 className="mt-2 font-heading text-lg font-semibold text-navy">Mes réservations</h2>

        {loading && <p className="mt-4 text-sm text-gray-500">Chargement...</p>}
        {!loading && bookings.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-gray-200 bg-cloud/60 p-8 text-center">
            <p className="text-sm text-gray-500">Tu n'as pas encore de réservation.</p>
            <Link to="/boats" className="mt-3 inline-block rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-light">
              Trouver un bateau →
            </Link>
          </div>
        )}

        <div className="mt-4 space-y-3">
          {bookings.map((b) => {
            const boat = b.Boat;
            const img = resolveImageUrl(boat?.imageUrl, 400);
            const contract = contracts.find((c) => c.bookingId === b.id);
            const canReview = b.statut === "confirmee" || b.statut === "terminee";

            return (
              <div key={b.id} className="flex gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-[0_2px_10px_rgba(10,42,67,0.05)] transition hover:shadow-[0_8px_20px_-10px_rgba(10,42,67,0.2)]">
                <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-gradient-to-br from-navy to-sky">
                  {img ? <img src={img} alt={boatAltText(boat)} className="h-full w-full object-cover" /> : (
                    <div className="flex h-full items-center justify-center"><BoatMark className="h-6 w-6 text-white/40" /></div>
                  )}
                </div>
                <div className="flex flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-heading text-sm font-semibold text-navy">{boat?.nom}</p>
                    <StatusBadge statut={b.statut} />
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">{formatDate(b.dateDebut)} → {formatDate(b.dateFin)}</p>
                  <p className="mt-0.5 text-xs font-semibold text-navy">{b.montantTotal} €</p>
                  <div className="mt-2 flex gap-2">
                    {b.statut === "acceptee" && (
                      <Link to={`/reservations/${b.id}`} className="rounded-lg bg-navy px-3 py-1 text-xs font-semibold text-white hover:bg-navy-light">
                        Payer maintenant
                      </Link>
                    )}
                    {contract && (
                      <button type="button" onClick={() => downloadContract(contract.id)} className="rounded-lg border border-gray-300 px-3 py-1 text-xs font-semibold text-navy hover:border-navy">
                        Contrat PDF
                      </button>
                    )}
                    {canReview && (
                      <button type="button" onClick={() => setReviewBooking(b)} className="rounded-lg border border-navy px-3 py-1 text-xs font-semibold text-navy hover:bg-cloud">
                        Laisser un avis
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
