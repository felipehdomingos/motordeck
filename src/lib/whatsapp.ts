// Link de conversa no WhatsApp (sem API): o atendente envia a mensagem pelo próprio aplicativo.
export function whatsappLink(phone: string, text = '') {
  const digits = phone.replace(/\D/g, '');
  const full = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${full}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
