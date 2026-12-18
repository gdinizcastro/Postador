// Constantes da aprovação de posts que o site público também usa (sem puxar o banco junto).
export const MAX_APPROVERS = 5; // aprovadores do cliente por empresa

// Aviso pelo WhatsApp já funcionando? Enquanto o número e os modelos de mensagem da Meta não estão
// prontos, o site diz "WhatsApp em breve" e o cliente recebe só o e-mail. Mude para true quando ligar.
export const WHATSAPP_APPROVALS_LIVE = false;
export const APPROVAL_CHANNELS = WHATSAPP_APPROVALS_LIVE ? "por e-mail e WhatsApp" : "por e-mail (WhatsApp em breve)";
