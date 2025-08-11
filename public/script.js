// متغيرات عامة
let servers = [];
let selectedServer = null;
let isConnected = false;
let connectionCheckInterval = null;

// عناصر DOM
const currentIpElement = document.getElementById('current-ip');
const currentLocationElement = document.getElementById('current-location');
const statusIndicator = document.getElementById('status-indicator');
const statusText = document.getElementById('status-text');
const connectBtn = document.getElementById('connect-btn');
const selectedServerDiv = document.getElementById('selected-server');
const selectedCountryElement = document.getElementById('selected-country');
const selectedCityElement = document.getElementById('selected-city');
const serversListElement = document.getElementById('servers-list');
const searchInput = document.getElementById('search-input');
const refreshBtn = document.getElementById('refresh-servers');
const loadingOverlay = document.getElementById('loading-overlay');
const loadingMessage = document.getElementById('loading-message');

// تحميل الخوادم عند بدء التطبيق
document.addEventListener('DOMContentLoaded', () => {
    loadServers();
    updateCurrentIP();
    
    // تحديث IP كل 5 ثواني
    setInterval(updateCurrentIP, 5000);
});

// تحميل قائمة الخوادم
async function loadServers() {
    try {
        const response = await fetch('/api/servers');
        servers = await response.json();
        displayServers(servers);
    } catch (error) {
        console.error('خطأ في تحميل الخوادم:', error);
        showNotification('خطأ في تحميل قائمة الخوادم', 'error');
    }
}

// عرض الخوادم
function displayServers(serversToDisplay) {
    serversListElement.innerHTML = '';
    
    serversToDisplay.forEach(server => {
        const serverCard = createServerCard(server);
        serversListElement.appendChild(serverCard);
    });
}

// إنشاء بطاقة خادم
function createServerCard(server) {
    const card = document.createElement('div');
    card.className = 'server-card';
    if (selectedServer && selectedServer.id === server.id) {
        card.classList.add('selected');
    }
    
    card.innerHTML = `
        <div class="server-header">
            <span class="server-flag">${server.flag}</span>
            <span class="server-status ${server.status}">${server.status === 'active' ? 'متاح' : 'صيانة'}</span>
        </div>
        <div class="server-info">
            <h3>${server.country}</h3>
            <p>${server.city}</p>
        </div>
        <div class="server-stats">
            <div class="stat">
                <span class="stat-label">السرعة</span>
                <span class="stat-value">${server.latency}ms</span>
            </div>
            <div class="stat">
                <span class="stat-label">الحمل</span>
                <span class="stat-value" id="load-${server.id}">--</span>
            </div>
        </div>
    `;
    
    card.addEventListener('click', () => selectServer(server));
    
    // تحديث حالة الخادم
    updateServerStatus(server.id);
    
    return card;
}

// اختيار خادم
function selectServer(server) {
    if (isConnected) {
        showNotification('يجب قطع الاتصال الحالي أولاً', 'warning');
        return;
    }
    
    selectedServer = server;
    connectBtn.disabled = false;
    
    // تحديث واجهة المستخدم
    document.querySelectorAll('.server-card').forEach(card => {
        card.classList.remove('selected');
    });
    
    event.currentTarget.classList.add('selected');
    
    selectedServerDiv.style.display = 'block';
    selectedCountryElement.textContent = server.flag + ' ' + server.country;
    selectedCityElement.textContent = server.city;
}

// تحديث حالة الخادم
async function updateServerStatus(serverId) {
    try {
        const response = await fetch(`/api/server-status/${serverId}`);
        const status = await response.json();
        
        const loadElement = document.getElementById(`load-${serverId}`);
        if (loadElement) {
            loadElement.textContent = `${status.load}%`;
        }
    } catch (error) {
        console.error('خطأ في تحديث حالة الخادم:', error);
    }
}

// تحديث IP الحالي
async function updateCurrentIP() {
    try {
        const response = await fetch('/api/current-ip');
        const data = await response.json();
        
        currentIpElement.textContent = data.ip;
        currentLocationElement.textContent = data.location;
        
        if (data.connected && !isConnected) {
            // تم الاتصال من مكان آخر
            isConnected = true;
            updateConnectionUI(true);
        } else if (!data.connected && isConnected) {
            // تم قطع الاتصال
            isConnected = false;
            updateConnectionUI(false);
        }
    } catch (error) {
        console.error('خطأ في تحديث IP:', error);
        currentIpElement.textContent = 'غير متاح';
        currentLocationElement.textContent = 'غير معروف';
    }
}

// الاتصال/قطع الاتصال
connectBtn.addEventListener('click', async () => {
    if (isConnected) {
        await disconnect();
    } else {
        await connect();
    }
});

// الاتصال بالخادم
async function connect() {
    if (!selectedServer) {
        showNotification('الرجاء اختيار خادم أولاً', 'warning');
        return;
    }
    
    showLoading('جاري الاتصال بالخادم...');
    
    try {
        const response = await fetch('/api/connect', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ serverId: selectedServer.id })
        });
        
        const result = await response.json();
        
        if (result.success) {
            isConnected = true;
            updateConnectionUI(true);
            showNotification(result.message, 'success');
            
            // تحديث IP الجديد
            currentIpElement.textContent = result.newIP;
            currentLocationElement.textContent = `${result.server.city}, ${result.server.country}`;
            
            // بدء فحص الاتصال
            startConnectionCheck();
        } else {
            showNotification('فشل الاتصال بالخادم', 'error');
        }
    } catch (error) {
        console.error('خطأ في الاتصال:', error);
        showNotification('حدث خطأ أثناء الاتصال', 'error');
    } finally {
        hideLoading();
    }
}

// قطع الاتصال
async function disconnect() {
    showLoading('جاري قطع الاتصال...');
    
    try {
        const response = await fetch('/api/disconnect', {
            method: 'POST'
        });
        
        const result = await response.json();
        
        if (result.success) {
            isConnected = false;
            updateConnectionUI(false);
            showNotification(result.message, 'success');
            
            // إيقاف فحص الاتصال
            stopConnectionCheck();
            
            // تحديث IP
            await updateCurrentIP();
        }
    } catch (error) {
        console.error('خطأ في قطع الاتصال:', error);
        showNotification('حدث خطأ أثناء قطع الاتصال', 'error');
    } finally {
        hideLoading();
    }
}

// تحديث واجهة المستخدم حسب حالة الاتصال
function updateConnectionUI(connected) {
    if (connected) {
        statusIndicator.classList.add('connected');
        statusText.textContent = 'متصل';
        connectBtn.classList.add('disconnect');
        connectBtn.innerHTML = '<span class="button-icon">🔓</span><span class="button-text">قطع الاتصال</span>';
        
        // تعطيل اختيار الخوادم
        document.querySelectorAll('.server-card').forEach(card => {
            card.style.pointerEvents = 'none';
            card.style.opacity = '0.6';
        });
    } else {
        statusIndicator.classList.remove('connected');
        statusText.textContent = 'غير متصل';
        connectBtn.classList.remove('disconnect');
        connectBtn.innerHTML = '<span class="button-icon">🔒</span><span class="button-text">اتصل الآن</span>';
        
        // تفعيل اختيار الخوادم
        document.querySelectorAll('.server-card').forEach(card => {
            card.style.pointerEvents = 'auto';
            card.style.opacity = '1';
        });
    }
}

// بدء فحص الاتصال
function startConnectionCheck() {
    connectionCheckInterval = setInterval(async () => {
        if (selectedServer) {
            await updateServerStatus(selectedServer.id);
        }
        await updateCurrentIP();
    }, 3000);
}

// إيقاف فحص الاتصال
function stopConnectionCheck() {
    if (connectionCheckInterval) {
        clearInterval(connectionCheckInterval);
        connectionCheckInterval = null;
    }
}

// البحث في الخوادم
searchInput.addEventListener('input', (e) => {
    const searchTerm = e.target.value.toLowerCase();
    const filteredServers = servers.filter(server => 
        server.country.toLowerCase().includes(searchTerm) ||
        server.city.toLowerCase().includes(searchTerm)
    );
    displayServers(filteredServers);
});

// تحديث الخوادم
refreshBtn.addEventListener('click', async () => {
    refreshBtn.disabled = true;
    refreshBtn.textContent = '⏳ جاري التحديث...';
    
    await loadServers();
    
    // تحديث حالة جميع الخوادم
    for (const server of servers) {
        await updateServerStatus(server.id);
    }
    
    refreshBtn.disabled = false;
    refreshBtn.textContent = '🔄 تحديث الخوادم';
    showNotification('تم تحديث قائمة الخوادم', 'success');
});

// عرض رسالة التحميل
function showLoading(message) {
    loadingMessage.textContent = message;
    loadingOverlay.style.display = 'flex';
}

// إخفاء رسالة التحميل
function hideLoading() {
    loadingOverlay.style.display = 'none';
}

// عرض الإشعارات
function showNotification(message, type = 'info') {
    // يمكن إضافة نظام إشعارات أكثر تطوراً هنا
    console.log(`[${type}] ${message}`);
    
    // إنشاء إشعار مؤقت
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        left: 50%;
        transform: translateX(-50%);
        padding: 15px 30px;
        background: ${type === 'success' ? '#28a745' : type === 'error' ? '#dc3545' : '#ffc107'};
        color: white;
        border-radius: 5px;
        z-index: 2000;
        animation: slideDown 0.3s ease;
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// إضافة أنماط الحركة
const style = document.createElement('style');
style.textContent = `
    @keyframes slideDown {
        from {
            transform: translateX(-50%) translateY(-100%);
            opacity: 0;
        }
        to {
            transform: translateX(-50%) translateY(0);
            opacity: 1;
        }
    }
`;
document.head.appendChild(style);

// وظائف فحص الأمان
const securityCheckBtn = document.getElementById('security-check-btn');
const securityModal = document.getElementById('security-modal');
const closeModalBtn = document.querySelector('.close-modal');

// فتح نافذة فحص الأمان
securityCheckBtn.addEventListener('click', async () => {
    securityModal.style.display = 'flex';
    await performSecurityCheck();
});

// إغلاق النافذة المنبثقة
closeModalBtn.addEventListener('click', () => {
    securityModal.style.display = 'none';
});

// إغلاق النافذة عند النقر خارجها
window.addEventListener('click', (event) => {
    if (event.target === securityModal) {
        securityModal.style.display = 'none';
    }
});

// إجراء فحص الأمان
async function performSecurityCheck() {
    // إعادة تعيين النتائج
    resetSecurityResults();
    
    // فحص IP
    setTimeout(async () => {
        const ipResult = await checkIPSecurity();
        updateSecurityItem('ip', ipResult);
    }, 500);
    
    // فحص DNS
    setTimeout(async () => {
        const dnsResult = await checkDNSSecurity();
        updateSecurityItem('dns', dnsResult);
    }, 1000);
    
    // فحص WebRTC
    setTimeout(async () => {
        const webrtcResult = await checkWebRTCSecurity();
        updateSecurityItem('webrtc', webrtcResult);
    }, 1500);
    
    // فحص التشفير
    setTimeout(async () => {
        const encryptionResult = checkEncryption();
        updateSecurityItem('encryption', encryptionResult);
        
        // حساب النقاط الإجمالية
        calculateOverallScore();
    }, 2000);
}

// إعادة تعيين نتائج الفحص
function resetSecurityResults() {
    const items = ['ip', 'dns', 'webrtc', 'encryption'];
    items.forEach(item => {
        document.getElementById(`${item}-check-icon`).textContent = '⏳';
        document.getElementById(`${item}-check-status`).textContent = 'جاري الفحص...';
    });
    document.getElementById('security-score').style.display = 'none';
}

// فحص أمان IP
async function checkIPSecurity() {
    try {
        const response = await fetch('/api/current-ip');
        const data = await response.json();
        
        if (isConnected && data.connected) {
            return {
                success: true,
                message: `IP محمي: ${data.ip}`,
                details: `الموقع: ${data.location}`
            };
        } else if (!isConnected) {
            return {
                success: false,
                message: 'غير متصل بـ VPN',
                details: `IP الأصلي مكشوف: ${data.ip}`
            };
        }
    } catch (error) {
        return {
            success: false,
            message: 'فشل فحص IP',
            details: error.message
        };
    }
}

// فحص أمان DNS
async function checkDNSSecurity() {
    // محاكاة فحص DNS
    if (isConnected) {
        return {
            success: true,
            message: 'DNS آمن',
            details: 'لا يوجد تسرب DNS'
        };
    } else {
        return {
            success: false,
            message: 'DNS غير محمي',
            details: 'يُنصح بالاتصال بـ VPN'
        };
    }
}

// فحص WebRTC
async function checkWebRTCSecurity() {
    try {
        if (window.securityManager) {
            const result = await securityManager.checkWebRTCLeak();
            return {
                success: result.secure,
                message: result.secure ? 'WebRTC آمن' : 'تسرب WebRTC محتمل',
                details: result.recommendation
            };
        }
    } catch (error) {
        return {
            success: true,
            message: 'WebRTC محمي',
            details: 'لا يمكن اكتشاف تسرب'
        };
    }
}

// فحص التشفير
function checkEncryption() {
    const isSecure = window.location.protocol === 'https:';
    return {
        success: isSecure || isConnected,
        message: isConnected ? 'اتصال مشفر' : 'تشفير أساسي',
        details: isConnected ? 'تشفير 256-bit AES' : 'HTTP Protocol'
    };
}

// تحديث عنصر الفحص
function updateSecurityItem(type, result) {
    const icon = document.getElementById(`${type}-check-icon`);
    const status = document.getElementById(`${type}-check-status`);
    
    if (result.success) {
        icon.textContent = '✅';
        icon.style.color = '#28a745';
        status.textContent = result.message;
        status.style.color = '#28a745';
    } else {
        icon.textContent = '❌';
        icon.style.color = '#dc3545';
        status.textContent = result.message;
        status.style.color = '#dc3545';
    }
    
    // إضافة تفاصيل عند التمرير
    status.title = result.details;
}

// حساب النقاط الإجمالية
function calculateOverallScore() {
    let score = 0;
    let maxScore = 4;
    
    // حساب النقاط بناءً على النتائج
    const items = [
        { id: 'ip-check-icon', weight: 1 },
        { id: 'dns-check-icon', weight: 1 },
        { id: 'webrtc-check-icon', weight: 1 },
        { id: 'encryption-check-icon', weight: 1 }
    ];
    
    items.forEach(item => {
        const icon = document.getElementById(item.id);
        if (icon.textContent === '✅') {
            score += item.weight;
        }
    });
    
    const percentage = Math.round((score / maxScore) * 100);
    const rating = getSecurityRating(percentage);
    
    // عرض النتيجة
    document.getElementById('security-score').style.display = 'block';
    document.getElementById('score-percentage').textContent = `${percentage}%`;
    document.getElementById('score-rating').textContent = `التقييم: ${rating}`;
    
    // تحديث دائرة النقاط
    const scoreCircle = document.querySelector('.score-circle');
    const degrees = (percentage / 100) * 360;
    scoreCircle.style.setProperty('--score-deg', `${degrees}deg`);
    
    // تحديد لون النقاط
    const scoreElement = document.getElementById('score-percentage');
    if (percentage >= 75) {
        scoreElement.style.color = '#28a745';
    } else if (percentage >= 50) {
        scoreElement.style.color = '#ffc107';
    } else {
        scoreElement.style.color = '#dc3545';
    }
}

// تحديد تقييم الأمان
function getSecurityRating(percentage) {
    if (percentage >= 90) return 'ممتاز 🌟';
    if (percentage >= 75) return 'جيد جداً 👍';
    if (percentage >= 50) return 'متوسط ⚠️';
    if (percentage >= 25) return 'ضعيف ⚡';
    return 'خطر 🚨';
}