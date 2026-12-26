// Duração do login, em segundos.
const DAY = 24 * 3600;
export const SESSION_MAX_AGE = 400 * DAY; // teto dos navegadores para um cookie
export const SESSION_UPDATE_AGE = DAY; // renovada no máximo uma vez por dia
export const SESSION_SHORT_AGE = DAY; // "Manter-me conectado" desmarcado (o cookie some ao fechar o navegador)
