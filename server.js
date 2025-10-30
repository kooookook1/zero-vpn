require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path =require('path');
const axios = require('axios');
const { spawn } = require('child_process');
const fs = require('fs');

const app = express();
const PORT = 52076;

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

let vpnServers = [];
let openvpnProcess = null;
let userOriginalIP = null;

// تحميل الخوادم من ملفات .ovpn
function loadVpnServers() {
    const configsPath = path.join(__dirname, 'vpn_configs');
    try {
        const files = fs.readdirSync(configsPath);
        vpnServers = files
            .filter(file => file.endsWith('.ovpn'))
            .map((file, index) => {
                const country = file.match(/vpnbook-([a-z]{2,})/i);
                return {
                    id: index + 1,
                    fileName: file,
                    country: country ? country[1].toUpperCase() : 'Unknown',
                    city: 'Default',
                    flag: '🌍',
                    status: 'active',
                    latency: 50 + Math.floor(Math.random() * 50)
                };
            });
    } catch (error) {
        console.error('Error loading VPN configs:', error);
    }
}

// API للحصول على قائمة الخوادم
app.get('/api/servers', (req, res) => {
    res.json(vpnServers);
});

// API للحصول على IP الحالي
app.get('/api/current-ip', async (req, res) => {
    try {
        if (!userOriginalIP) {
            const response = await axios.get('https://api.ipify.org?format=json');
            userOriginalIP = response.data.ip;
        }

        const response = await axios.get('https://api.ipify.org?format=json', { timeout: 3000 });
        const currentIP = response.data.ip;

        res.json({
            ip: currentIP,
            location: openvpnProcess ? 'Protected' : 'Your Location',
            connected: !!openvpnProcess,
            originalIP: userOriginalIP
        });
    } catch (error) {
        res.status(500).json({
            ip: userOriginalIP || 'Error fetching IP',
            location: 'Unknown',
            connected: !!openvpnProcess,
            error: 'Failed to fetch current IP'
        });
    }
});

// API للاتصال بخادم VPN
app.post('/api/connect', async (req, res) => {
    if (openvpnProcess) {
        return res.status(400).json({ error: 'Already connected to a VPN.' });
    }

    const { serverId } = req.body;
    const server = vpnServers.find(s => s.id === serverId);
    if (!server) {
        return res.status(404).json({ error: 'Server not found.' });
    }

    const configPath = path.join(__dirname, 'vpn_configs', server.fileName);
    const authPath = path.join(__dirname, 'auth.txt');

    const username = process.env.VPN_USERNAME;
    const password = process.env.VPN_PASSWORD;

    if (!username || !password) {
        return res.status(500).json({ error: 'VPN credentials not configured on the server.' });
    }

    fs.writeFileSync(authPath, `${username}\n${password}`);

    const args = ['--config', configPath, '--auth-user-pass', authPath];

    openvpnProcess = spawn('openvpn', args);

    let connectionEstablished = false;

    const connectionTimeout = setTimeout(() => {
        if (!connectionEstablished) {
            openvpnProcess.kill('SIGTERM');
            res.status(500).json({ success: false, error: 'Connection timed out.' });
        }
    }, 20000); // 20 seconds timeout

    openvpnProcess.stdout.on('data', (data) => {
        console.log(`OpenVPN stdout: ${data}`);
        if (data.toString().includes('Initialization Sequence Completed')) {
            connectionEstablished = true;
            clearTimeout(connectionTimeout);
            res.json({
                success: true,
                message: `Successfully connected to ${server.country}`
            });
        }
    });

    openvpnProcess.stderr.on('data', (data) => {
        console.error(`OpenVPN stderr: ${data}`);
    });

    openvpnProcess.on('error', (err) => {
        console.error('Failed to start OpenVPN process:', err);
        clearTimeout(connectionTimeout);
        openvpnProcess = null;
        fs.unlinkSync(authPath);
        if(!res.headersSent){
            res.status(500).json({ success: false, error: 'Failed to start VPN process.' });
        }
    });

    openvpnProcess.on('close', (code) => {
        console.log(`OpenVPN process exited with code ${code}`);
        clearTimeout(connectionTimeout);
        openvpnProcess = null;
        if (fs.existsSync(authPath)) {
            fs.unlinkSync(authPath);
        }
        if (!connectionEstablished && !res.headersSent) {
            res.status(500).json({ success: false, error: `VPN process exited with code ${code}` });
        }
    });
});

// API لقطع الاتصال
app.post('/api/disconnect', (req, res) => {
    if (!openvpnProcess) {
        return res.status(400).json({ error: 'Not connected to any VPN.' });
    }

    openvpnProcess.kill('SIGTERM');

    res.json({ success: true, message: 'Disconnected successfully.' });
});

// API لفحص حالة الخوادم (محاكاة)
app.get('/api/server-status/:serverId', (req, res) => {
    const serverId = parseInt(req.params.serverId);
    const server = vpnServers.find(s => s.id === serverId);

    if (!server) {
        return res.status(404).json({ error: 'Server not found.' });
    }

    res.json({
        serverId: server.id,
        status: 'active',
        latency: server.latency + Math.floor(Math.random() * 20) - 10,
        uptime: '99.9%',
        load: Math.floor(Math.random() * 30) + 20
    });
});

app.listen(PORT, '0.0.0.0', () => {
    loadVpnServers();
    console.log(`Zero VPN Server running on http://localhost:${PORT}`);
    console.log('Available VPN servers:', vpnServers.map(s => s.country));
});
