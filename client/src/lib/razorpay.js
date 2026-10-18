export function loadRazorpayScript() {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Could not load the Razorpay checkout script.'));
    document.body.appendChild(script);
  });
}

export async function openRazorpayCheckout({ keyId, orderId, amount, name, email, phone }) {
  await loadRazorpayScript();

  return new Promise((resolve, reject) => {
    const options = {
      key: keyId,
      amount,
      currency: 'INR',
      name: 'Eatly',
      description: name || 'Food order',
      order_id: orderId,
      prefill: {
        name: name || '',
        email: email || '',
        contact: phone || '',
      },
      theme: { color: '#e23744' },
      modal: { ondismiss: () => reject(new Error('PAYMENT_DISMISSED')) },
      handler: (response) => resolve(response),
    };

    const checkout = new window.Razorpay(options);
    checkout.on('payment.failed', (response) => {
      reject(new Error(response?.error?.description || 'Payment failed. Please try again.'));
    });
    checkout.open();
  });
}
