// server.js - Mokgoba full site v2 (donations + emails)
const express = require('express');
const path = require('path');
const fs = require('fs');
const bodyParser = require('body-parser');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
const PORT = process.env.PORT || 3000;
app.use(cors());
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname,'public')));

// Contact & registration info
const contact = {
  businessName: "Mokgoba Biz Hub",
  parentOrg: "Ithemba Lokwakha Group (Pty) Ltd",
  phoneLocal: "0660627939",
  whatsappInternational: "277660627939",
  email: "bizhubmkg@gmail.com",
  address: "Mokgoba Biz Hub, Benoni, Gauteng, South Africa",
  registration: "Reg: 2025/456824/07",
  csc: "CSD: MAAA1621580",
  bee: "BEE: 100% Compliant",
  iwna: "IWNSA Registered"
};

// load services
let services = [];
try {
  const p = path.join(__dirname,'data','services.json');
  if (fs.existsSync(p)) services = JSON.parse(fs.readFileSync(p,'utf8'));
} catch(e){ console.error('services load', e); }

app.get('/api/services', (req, res) => res.json({ success:true, services }));
app.get('/api/contact', (req, res) => res.json({ success:true, contact }));

let donations = [];
let orders = [];

// Setup nodemailer transporter if SMTP env vars provided
let transporter = null;
if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = require('nodemailer').createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT ? parseInt(process.env.SMTP_PORT) : 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  });
  console.log('Email transporter configured.');
} else {
  console.log('No SMTP configuration found — donation emails will not be sent automatically. Set SMTP_HOST, SMTP_USER, SMTP_PASS as env vars.');
}

// Donation endpoint
app.post('/api/donate', async (req, res) => {
  const b = req.body || {};
  const donation = {
    id: donations.length + 1,
    name: b.name || 'Anonymous',
    email: b.email || null,
    phone: b.phone || null,
    amount: b.amount || null,
    serviceArea: b.serviceArea || null,
    method: b.method || null,
    createdAt: new Date().toISOString()
  };
  donations.push(donation);

  const thankYouText = `Dear ${donation.name},

Thank you for supporting Mokgoba Biz Hub. We appreciate your contribution of R${donation.amount} towards ${donation.serviceArea}.
We donate 5% of our income to charities and community initiatives (currently Eyethu Foundation).

Kind regards,
Mokgoba Biz Hub`;

  // Send confirmation email to donor (if email provided and transporter configured)
  if (transporter && donation.email) {
    try {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'no-reply@mokgobabizhub.co.za',
        to: donation.email,
        subject: 'Thank you for your donation to Mokgoba Biz Hub',
        text: thankYouText
      });
    } catch(err) {
      console.error('Email send error:', err);
    }
  }

  // Notify admin if ADMIN_EMAIL set
  try {
    if (transporter && process.env.ADMIN_EMAIL) {
      await transporter.sendMail({
        from: process.env.SMTP_FROM || 'no-reply@mokgobabizhub.co.za',
        to: process.env.ADMIN_EMAIL,
        subject: `New donation received: R${donation.amount}`,
        text: `Donation details:\n${JSON.stringify(donation,null,2)}`
      });
    }
  } catch(e) { console.error('Admin email error', e); }

  return res.json({ success:true, donation, message: 'Thank you — a confirmation has been sent (if you supplied an email). For EFT use the bank details provided on the page.' });
});

// order endpoint (for quote/contact requests)
app.post('/api/order', (req, res) => {
  const b = req.body || {};
  const o = {
    id: orders.length + 1,
    createdAt: new Date().toISOString(),
    customerName: b.customerName || 'Guest',
    customerPhone: b.customerPhone || null,
    serviceTitle: b.serviceTitle || null,
    notes: b.notes || null
  };
  orders.push(o);
  const m = encodeURIComponent(`New enquiry from ${o.customerName} - ${o.serviceTitle}`);
  const whatsappUrl = `https://wa.me/${contact.whatsappInternational}?text=${m}`;
  return res.json({ success:true, order:o, whatsappUrl });
});

app.post('/api/chat', (req, res) => {
  const msg = ((req.body||{}).message||'').toLowerCase();
  let reply = "👋 Hi! I'm the Mokgoba Biz Hub Assistant. Ask me about prices or services.";
  if (msg.includes('internet')) reply = 'Internet: 15min R6, 30min R11, 1hr R20.';
  if (msg.includes('print') || msg.includes('printing')) reply = 'Printing: A4 B/W R3, A4 Colour R9.';
  if (msg.includes('design')) reply = 'Design: Logo R500, flyers R350.';
  if (msg.includes('laminate') || msg.includes('laminating')) reply = 'Laminating: A4 R10, A3 R25.';
  return res.json({ success:true, reply });
});

app.get('*', (req, res) => {
  const idx = path.join(__dirname,'public','index.html');
  if (fs.existsSync(idx)) res.sendFile(idx);
  else res.status(404).send('Not found');
});

app.listen(PORT, () => console.log(`Mokgoba v2 running on port ${PORT}`));
