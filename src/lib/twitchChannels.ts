// Chaînes Twitch de la guilde mises en avant en direct (section "Streams
// Twitch" de la vitrine). Le lecteur Twitch affiche automatiquement un
// écran "hors ligne" quand la chaîne ne stream pas, pas besoin de vérifier
// le statut nous-mêmes. 4 chaînes maximum (grille 2×2) : au-delà, les
// suivantes ne sont pas affichées.
export const MAX_LIVE_CHANNELS = 4;
export const TWITCH_LIVE_CHANNELS: string[] = ["lycharz", "mazunoir", "faerrumtv", "xeqtrzz"];
