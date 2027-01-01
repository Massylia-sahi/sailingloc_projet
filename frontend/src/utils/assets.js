// Les fichiers statiques (photos de bateaux) sont servis à la racine du
// serveur (/uploads/boats/...), pas sous /api — on retire donc le /api de
// VITE_API_URL pour reconstruire la bonne URL d'image. Centralisé ici car
// utilisé à la fois par la liste des bateaux et la fiche détail.
const ASSET_BASE_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000/api"
).replace(/\/api\/?$/, "");

// Photos hébergées sur Cloudinary : on demande une version optimisée
// (format moderne WebP/AVIF selon le navigateur, qualité automatique,
// largeur limitée) au lieu du fichier original, souvent très lourd.
export function optimizeCloudinaryUrl(url, width = 1200) {
  if (!url || !url.includes("res.cloudinary.com") || !url.includes("/upload/")) return url;
  // Ne pas ajouter une deuxième transformation si l'URL en contient déjà une
  if (/\/upload\/[a-z]_[^/]*\//.test(url)) return url;
  return url.replace("/upload/", `/upload/f_auto,q_auto,c_limit,w_${width}/`);
}

export function resolveImageUrl(imageUrl, width = 1200) {
  if (!imageUrl) return null;
  const url = imageUrl.startsWith("http") ? imageUrl : `${ASSET_BASE_URL}${imageUrl}`;
  return optimizeCloudinaryUrl(url, width);
}
