export function openWhatsApp(phone, message = '') {
  const cleaned = phone.replace(/[^0-9]/g, '');
  const text = encodeURIComponent(message);
  window.open(`https://wa.me/${cleaned}?text=${text}`, '_blank');
}

export function generateOfflineAlert(staff) {
  return `🚨 Orbit Alert\nStaff ${staff.name} offline for 30+ min.\nLast: https://maps.google.com/?q=${staff.lat},${staff.lng}`;
}

export function callStaff(phone) {
  window.location.href = `tel:${phone.replace(/[^0-9]/g, '')}`;
}
