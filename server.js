const express = require('express');
const cors = require('cors');
const path = require('path');
const axios = require('axios');

const app = express();
const PORT = 52076;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// قائمة الخوادم المتاحة
const vpnServers = [
  { id: 1, country: 'الولايات المتحدة', city: 'نيويورك', flag: '🇺🇸', ip: '104.21.0.0', status: 'active', latency: 25 },
  { id: 2, country: 'الولايات المتحدة', city: 'لوس أنجلوس', flag: '🇺🇸', ip: '104.22.0.0', status: 'active', latency: 30 },
  { id: 3, country: 'المملكة المتحدة', city: 'لندن', flag: '🇬🇧', ip: '185.60.0.0', status: 'active', latency: 45 },
  { id: 4, country: 'ألمانيا', city: 'فرانكفورت', flag: '🇩🇪', ip: '185.230.0.0', status: 'active', latency: 50 },
  { id: 5, country: 'فرنسا', city: 'باريس', flag: '🇫🇷', ip: '185.15.0.0', status: 'active', latency: 55 },
  { id: 6, country: 'كندا', city: 'تورونتو', flag: '🇨🇦', ip: '104.25.0.0', status: 'active', latency: 35 },
  { id: 7, country: 'اليابان', city: 'طوكيو', flag: '🇯🇵', ip: '103.21.0.0', status: 'active', latency: 120 },
  { id: 8, country: 'سنغافورة', city: 'سنغافورة', flag: '🇸🇬', ip: '103.31.0.0', status: 'active', latency: 150 },
  { id: 9, country: 'أستراليا', city: 'سيدني', flag: '🇦🇺', ip: '103.43.0.0', status: 'active', latency: 180 },
  { id: 10, country: 'هولندا', city: 'أمستردام', flag: '🇳🇱', ip: '185.148.0.0', status: 'active', latency: 60 },
  { id: 11, country: 'السويد', city: 'ستوكهولم', flag: '🇸🇪', ip: '185.213.0.0', status: 'active', latency: 65 },
  { id: 12, country: 'سويسرا', city: 'زيورخ', flag: '🇨🇭', ip: '185.101.0.0', status: 'active', latency: 70 }
];

// محاكاة الاتصال بـ VPN
let currentConnection = null;
let userOriginalIP = null;

// API للحصول على قائمة الخوادم
app.get('/api/servers', (req, res) => {
  res.json(vpnServers);
});

// API للحصول على IP الحالي
app.get('/api/current-ip', async (req, res) => {
  try {
    // محاكاة الحصول على IP الحقيقي
    if (!userOriginalIP) {
      userOriginalIP = req.ip || '192.168.1.1';
    }
    
    const currentIP = currentConnection ? currentConnection.ip : userOriginalIP;
    const location = currentConnection ? `${currentConnection.city}, ${currentConnection.country}` : 'موقعك الأصلي';
    
    res.json({
      ip: currentIP,
      location: location,
      connected: !!currentConnection,
      originalIP: userOriginalIP
    });
  } catch (error) {
    res.status(500).json({ error: 'خطأ في الحصول على معلومات IP' });
  }
});

// API للاتصال بخادم VPN
app.post('/api/connect', async (req, res) => {
  const { serverId } = req.body;
  
  const server = vpnServers.find(s => s.id === serverId);
  if (!server) {
    return res.status(404).json({ error: 'الخادم غير موجود' });
  }
  
  // محاكاة عملية الاتصال
  setTimeout(() => {
    currentConnection = server;
    res.json({
      success: true,
      message: `تم الاتصال بنجاح بخادم ${server.country}`,
      newIP: server.ip,
      server: server
    });
  }, 1500);
});

// API لقطع الاتصال
app.post('/api/disconnect', (req, res) => {
  currentConnection = null;
  res.json({
    success: true,
    message: 'تم قطع الاتصال بنجاح',
    currentIP: userOriginalIP
  });
});

// API لفحص حالة الخوادم
app.get('/api/server-status/:serverId', (req, res) => {
  const serverId = parseInt(req.params.serverId);
  const server = vpnServers.find(s => s.id === serverId);
  
  if (!server) {
    return res.status(404).json({ error: 'الخادم غير موجود' });
  }
  
  // محاكاة فحص حالة الخادم
  const status = Math.random() > 0.1 ? 'active' : 'maintenance';
  const latency = Math.floor(Math.random() * 50) + server.latency;
  
  res.json({
    serverId: server.id,
    status: status,
    latency: latency,
    uptime: '99.9%',
    load: Math.floor(Math.random() * 30) + 20
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Zero VPN Server running on http://localhost:${PORT}`);
});