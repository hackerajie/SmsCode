// ...原main.js内容全部搬过来...
// 配置常量
const BASE_URL = 'http://127.0.0.1:8000'; // 后端基础地址
const API_ENDPOINTS = {
    getCarriers: '/api/carriers',
    getPhones: '/api/phones',
    getMessages: '/api/messages'
};
const ITEMS_PER_PAGE = 20; // 每页显示数量

// 状态管理
let currentPage = 1;
let filteredMessages = [];
let totalMessages = 0;
let selectedCarriers = new Set();
let selectedPhones = new Set();

// 手机号分页相关状态
let currentPhonePage = 1;
let phoneItemsPerPage = 20;
let allPhones = []; // 存储所有手机号数据

// 运营商分页相关状态
let currentCarrierPage = 1;
let carrierItemsPerPage = 20;
let allCarriers = [];

// DOM 加载完成后初始化
document.addEventListener('DOMContentLoaded', async () => {
    await loadDataAndRender();
});

/**
 * 加载数据并渲染页面
 */
async function loadDataAndRender() {
    try {
        showFullscreenLoader();

        // 加载运营商数据
        const carriers = await fetchData(BASE_URL + API_ENDPOINTS.getCarriers);
        loadCarrierBubbles(carriers);

        // 加载手机号数据
        const phones = await fetchData(BASE_URL + API_ENDPOINTS.getPhones);
        loadPhoneBubbles(phones);

        // 初始加载短信数据
        await filterMessages(1);
    } catch (error) {
        showError('数据加载失败，请刷新页面重试');
        console.error('初始化错误:', error);
    } finally {
        hideFullscreenLoader();
    }
}

/**
 * 通用数据请求函数（带错误处理）
 * @param {string} url 请求地址
 * @returns {Promise<any>} 响应数据
 */
async function fetchData(url, options) {
    try {
        const response = await fetch(url, options);
        if (!response.ok) throw new Error(`HTTP错误: ${response.status}`);
        return await response.json();
    } catch (error) {
        showError('网络请求失败，请检查网络连接');
        console.error('请求错误:', error);
        return { messages: [], total: 0 }; // 返回空数据避免页面崩溃
    }
}

/**
 * 加载运营商气泡
 * @param {Array} carriers 运营商数据
 */
function loadCarrierBubbles(carriers) {
    allCarriers = carriers;
    currentCarrierPage = 1;
    renderCarrierBubbles();
    document.getElementById('carrierCount').textContent = carriers.length;
}

/**
 * 渲染运营商气泡（支持分页）
 */
function renderCarrierBubbles() {
    const container = document.getElementById('carrierBubbles');
    container.innerHTML = '';

    // 只在第一页显示"全部"选项
    if (currentCarrierPage === 1) {
        const allBubble = document.createElement('div');
        allBubble.className = 'bubble select-all';
        allBubble.textContent = '全部';
        if (selectedCarriers.size === 0) {
            allBubble.classList.add('active');
        }
        allBubble.addEventListener('click', () => {
            selectedCarriers.clear();
            document.querySelectorAll('#carrierBubbles .bubble').forEach(bubble => {
                bubble.classList.remove('active');
            });
            allBubble.classList.add('active');
            filterMessages(1);
        });
        container.appendChild(allBubble);
    }

    // 计算当前页应该显示的运营商
    const startIndex = (currentCarrierPage - 1) * carrierItemsPerPage;
    const endIndex = startIndex + carrierItemsPerPage;
    const currentPageCarriers = allCarriers.slice(startIndex, endIndex);

    // 运营商选项
    currentPageCarriers.forEach(carrier => {
        const bubble = document.createElement('div');
        bubble.className = 'bubble';
        bubble.textContent = `${carrier.name} (${carrier.count || 0})`;
        bubble.dataset.value = carrier.name;
        if (selectedCarriers.has(carrier.name)) {
            bubble.classList.add('active');
        }
        bubble.addEventListener('click', () => {
            if (selectedCarriers.has(carrier.name)) {
                selectedCarriers.delete(carrier.name);
                bubble.classList.remove('active');
            } else {
                selectedCarriers.add(carrier.name);
                bubble.classList.add('active');
            }
            // 无论在哪一页，只要选中了运营商，都需要取消"全部"选项的激活状态
            if (selectedCarriers.size > 0) {
                const allBubble = document.querySelector('#carrierBubbles .bubble.select-all');
                if (allBubble) {
                    allBubble.classList.remove('active');
                }
            } else {
                if (currentCarrierPage === 1) {
                    const allBubble = document.querySelector('#carrierBubbles .bubble.select-all');
                    if (allBubble) {
                        allBubble.classList.add('active');
                    }
                }
            }
            saveSelectionToLocalStorage();
            filterMessages(1);
        });
        container.appendChild(bubble);
    });

    // 更新分页控件
    updateCarrierPagination();
}

/**
 * 加载手机号气泡
 * @param {Array} phones 手机号数据
 */
function loadPhoneBubbles(phones) {
    allPhones = phones; // 保存所有手机号数据
    currentPhonePage = 1; // 重置到第一页
    renderPhoneBubbles();
    document.getElementById('phoneCount').textContent = phones.length;
}

/**
 * 渲染手机号气泡（支持分页）
 */
function renderPhoneBubbles() {
    const container = document.getElementById('phoneBubbles');
    container.innerHTML = '';

    // 只在第一页显示"全部"选项
    if (currentPhonePage === 1) {
        const allBubble = document.createElement('div');
        allBubble.className = 'bubble select-all';
        allBubble.textContent = '全部';

        // 只有在没有选中任何手机号时才激活"全部"选项
        if (selectedPhones.size === 0) {
            allBubble.classList.add('active');
        }

        allBubble.addEventListener('click', () => {
            selectedPhones.clear();
            document.querySelectorAll('#phoneBubbles .bubble').forEach(bubble => {
                bubble.classList.remove('active');
            });
            allBubble.classList.add('active');
            filterMessages(1);
        });
        container.appendChild(allBubble);
    }

    // 计算当前页应该显示的手机号
    const startIndex = (currentPhonePage - 1) * phoneItemsPerPage;
    const endIndex = startIndex + phoneItemsPerPage;
    const currentPagePhones = allPhones.slice(startIndex, endIndex);

    // 手机号选项
    currentPagePhones.forEach(phone => {
        const bubble = document.createElement('div');
        bubble.className = 'bubble';
        bubble.textContent = `${phone.number} (${phone.count || 0})`;
        bubble.dataset.value = phone.number;

        // 如果这个手机号在已选中列表中，设置为激活状态
        if (selectedPhones.has(phone.number)) {
            bubble.classList.add('active');
        }

        bubble.addEventListener('click', () => {
            if (selectedPhones.has(phone.number)) {
                selectedPhones.delete(phone.number);
                bubble.classList.remove('active');
            } else {
                selectedPhones.add(phone.number);
                bubble.classList.add('active');
            }

            // 无论在哪一页，只要选中了手机号，都需要取消"全部"选项的激活状态
            if (selectedPhones.size > 0) {
                // 如果第一页存在"全部"选项，取消其激活状态
                const allBubble = document.querySelector('#phoneBubbles .bubble.select-all');
                if (allBubble) {
                    allBubble.classList.remove('active');
                }
            } else {
                // 如果没有选中任何手机号，且当前页是第一页，激活"全部"选项
                if (currentPhonePage === 1) {
                    const allBubble = document.querySelector('#phoneBubbles .bubble.select-all');
                    if (allBubble) {
                        allBubble.classList.add('active');
                    }
                }
            }

            saveSelectionToLocalStorage();
            filterMessages(1);
        });

        container.appendChild(bubble);
    });

    // 更新分页控件
    updatePhonePagination();
}

/**
 * 保存选中状态到localStorage
 */
function saveSelectionToLocalStorage() {
    localStorage.setItem('selectedCarriers', JSON.stringify(Array.from(selectedCarriers)));
    localStorage.setItem('selectedPhones', JSON.stringify(Array.from(selectedPhones)));
}

/**
 * 根据条件筛选消息
 * @param {number} page 当前页码
 */
async function filterMessages(page = 1) {
    currentPage = page;
    const searchTerm = document.getElementById('searchInput').value.trim();

    try {
        showFullscreenLoader();

        const response = await fetchData(BASE_URL + API_ENDPOINTS.getMessages, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                carriers: Array.from(selectedCarriers),
                phones: Array.from(selectedPhones),
                page,
                page_size: ITEMS_PER_PAGE,
                search: searchTerm
            })
        });

        filteredMessages = response.messages || [];
        totalMessages = response.total || filteredMessages.length;
        loadMessages();
        updatePagination();
    } catch (error) {
        showError('筛选数据失败，请重试');
        filteredMessages = [];
        totalMessages = 0;
        loadMessages();
        updatePagination();
    } finally {
        hideFullscreenLoader();
    }
}

/**
 * 显示全屏加载动画
 */
function showFullscreenLoader() {
    const loader = document.getElementById('fullscreenLoader');
    loader.classList.add('show');

    // 禁用所有按钮
    document.querySelectorAll('button').forEach(btn => {
        btn.disabled = true;
    });
}

/**
 * 隐藏全屏加载动画
 */
function hideFullscreenLoader() {
    const loader = document.getElementById('fullscreenLoader');
    loader.classList.remove('show');

    // 启用所有按钮
    document.querySelectorAll('button').forEach(btn => {
        btn.disabled = false;
    });
}

/**
 * 加载短信列表
 */
function loadMessages() {
    const tbody = document.getElementById('messageBody');
    tbody.innerHTML = '';

    if (filteredMessages.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `<td colspan="6" style="text-align: center; color: #666;">没有找到符合条件的短信记录</td>`;
        tbody.appendChild(row);
        document.getElementById('messageCount').textContent = 0;
        return;
    }

    filteredMessages.forEach(message => {
        const row = document.createElement('tr');
        row.setAttribute('mid', message.id || '-');
        row.innerHTML = `
            <td>${message.carrier || '-'}</td>
            <td class="code" title="点击复制验证码" onclick="copyCodeToClipboard('${message.code}')">${message.code || '-'}</td>
            <td class="msg-content-cell">${message.content || '-'}</td>
            <td class="time msg-time-cell">${formatTimestamp(message.time)}</td>
            <td>${message.sender || '-'}</td>
            <td>${message.receiver || '-'}</td>
        `;
        tbody.appendChild(row);

        // 悬浮窗事件：除验证码列以外的所有列都显示悬浮窗
        Array.from(row.children).forEach((cell, idx) => {
            // idx=1为验证码列，跳过
            if (idx !== 1) {
                cell.addEventListener('mouseenter', (e) => showTooltip(cell.textContent, e));
                cell.addEventListener('mouseleave', hideTooltip);
            }
        });
    });

    document.getElementById('messageCount').textContent = totalMessages;
}

/**
 * 显示悬浮窗
 * @param {string} text 显示内容
 * @param {MouseEvent} event 鼠标事件
 */
function showTooltip(text, event) {
    const tooltip = document.getElementById('hoverTooltip');
    tooltip.textContent = text;
    tooltip.classList.add('show');
    // 定位在鼠标附近，避免超出窗口
    let x = event.clientX + 10;
    let y = event.clientY + 10;
    // 限制最大宽度和窗口边界
    setTimeout(() => {
        const rect = tooltip.getBoundingClientRect();
        if (x + rect.width > window.innerWidth) x = window.innerWidth - rect.width - 10;
        if (y + rect.height > window.innerHeight) y = window.innerHeight - rect.height - 10;
        tooltip.style.left = x + 'px';
        tooltip.style.top = y + 'px';
    }, 0);
}

/**
 * 隐藏悬浮窗
 */
function hideTooltip() {
    const tooltip = document.getElementById('hoverTooltip');
    tooltip.classList.remove('show');
    tooltip.textContent = '';
}

/**
 * 格式化时间戳
 * @param {number|string} timestamp 时间戳（秒或毫秒）
 * @returns {string} 格式化后的时间字符串
 */
function formatTimestamp(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(
        typeof timestamp === 'string' ?
        (timestamp.length === 10 ? timestamp * 1000 : timestamp) :
        timestamp * (timestamp.toString().length === 10 ? 1000 : 1)
    );
    return new Intl.DateTimeFormat('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
    }).format(date);
}

/**
 * 复制验证码到剪贴板
 * @param {string} code 验证码
 */
function copyCodeToClipboard(code) {
    if (!code || code === '-') return;

    // 创建临时textarea元素用于复制
    const tempTextArea = document.createElement('textarea');
    tempTextArea.value = code;
    tempTextArea.style.position = 'fixed';
    tempTextArea.style.top = '-100px';
    document.body.appendChild(tempTextArea);
    tempTextArea.focus();
    tempTextArea.select();

    try {
        document.execCommand('copy');
        showToast('验证码已复制到剪贴板');
    } catch (err) {
        console.error('复制失败:', err);
        showToast('复制失败，请手动复制');
    } finally {
        document.body.removeChild(tempTextArea);
    }
}

/**
 * 显示操作提示
 * @param {string} message 提示信息
 */
function showToast(message) {
    const toast = document.getElementById('copyToast');
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 1500);
}

/**
 * 显示错误信息
 * @param {string} message 错误内容
 */
function showError(message) {
    const errorEl = document.getElementById('errorMessage');
    errorEl.textContent = message;
    errorEl.style.display = 'block';
    setTimeout(() => {
        errorEl.style.display = 'none';
    }, 5000);
}

/**
 * 分页控制
 * @param {number} direction 翻页方向（-1上一页，1下一页）
 */
function changePage(direction) {
    const totalPages = Math.ceil(totalMessages / ITEMS_PER_PAGE);
    const newPage = currentPage + direction;
    if (newPage >= 1 && newPage <= totalPages) {
        filterMessages(newPage);
    }
}

/**
 * 跳转到指定页码
 */
function jumpToPage() {
    const input = document.getElementById('jumpPageInput');
    const totalPages = Math.max(1, Math.ceil(totalMessages / ITEMS_PER_PAGE));
    let page = parseInt(input.value, 10);
    if (isNaN(page) || page < 1 || page > totalPages) {
        showToast(`请输入1-${totalPages}之间的页码`);
        input.value = '';
        return;
    }
    filterMessages(page);
}

/**
 * 更新分页控件状态
 */
function updatePagination() {
    const totalPages = Math.max(1, Math.ceil(totalMessages / ITEMS_PER_PAGE));
    document.getElementById('pageInfo').textContent = `第${currentPage}页/共${totalPages}页`;
    document.getElementById('prevPage').disabled = currentPage === 1;
    document.getElementById('nextPage').disabled = currentPage === totalPages || totalMessages === 0;
    // 同步跳转输入框最大值
    const jumpInput = document.getElementById('jumpPageInput');
    jumpInput.max = totalPages;
}

/**
 * 手机号分页控制
 * @param {number} direction 翻页方向（-1上一页，1下一页）
 */
function changePhonePage(direction) {
    const totalPages = Math.ceil(allPhones.length / phoneItemsPerPage);
    const newPage = currentPhonePage + direction;
    if (newPage >= 1 && newPage <= totalPages) {
        currentPhonePage = newPage;
        renderPhoneBubbles();
    }
}

/**
 * 更新手机号分页控件状态
 */
function updatePhonePagination() {
    const totalPages = Math.max(1, Math.ceil(allPhones.length / phoneItemsPerPage));
    const paginationContainer = document.getElementById('phonePagination');

    if (allPhones.length > phoneItemsPerPage) {
        paginationContainer.style.display = 'flex';
        document.getElementById('phonePageInfo').textContent = `第${currentPhonePage}页/共${totalPages}页`;
        document.getElementById('phonePrevPage').disabled = currentPhonePage === 1;
        document.getElementById('phoneNextPage').disabled = currentPhonePage === totalPages;
    } else {
        paginationContainer.style.display = 'none';
    }
}

/**
 * 运营商分页控制
 * @param {number} direction 翻页方向（-1上一页，1下一页）
 */
function changeCarrierPage(direction) {
    const totalPages = Math.ceil(allCarriers.length / carrierItemsPerPage);
    const newPage = currentCarrierPage + direction;
    if (newPage >= 1 && newPage <= totalPages) {
        currentCarrierPage = newPage;
        renderCarrierBubbles();
    }
}

/**
 * 更新运营商分页控件状态
 */
function updateCarrierPagination() {
    const totalPages = Math.max(1, Math.ceil(allCarriers.length / carrierItemsPerPage));
    const paginationContainer = document.getElementById('carrierPagination');
    if (allCarriers.length > carrierItemsPerPage) {
        paginationContainer.style.display = 'flex';
        document.getElementById('carrierPageInfo').textContent = `第${currentCarrierPage}页/共${totalPages}页`;
        document.getElementById('carrierPrevPage').disabled = currentCarrierPage === 1;
        document.getElementById('carrierNextPage').disabled = currentCarrierPage === totalPages;
    } else {
        paginationContainer.style.display = 'none';
    }
}

/**
 * 处理搜索框回车事件
 * @param {Event} event 键盘事件
 */
function handleSearchKeyPress(event) {
    if (event.key === 'Enter') {
        filterMessages(1);
    }
}

/**
 * 点击查询按钮
 */
function onSearchClick() {
    filterMessages(1);
}

// 配置弹窗相关逻辑
const ADMIN_PASSWORD = 'admin'; // 可修改为你的密码
const passwordModal = document.getElementById('passwordModal');
const configModal = document.getElementById('configModal');
const passwordError = document.getElementById('passwordError');
const configSuccess = document.getElementById('configSuccess');
const adminPasswordInput = document.getElementById('adminPasswordInput');

// 齿轮点击事件
document.getElementById('configGear').addEventListener('click', () => {
    passwordError.style.display = 'none';
    adminPasswordInput.value = '';
    passwordModal.classList.add('show');
    adminPasswordInput.focus();
});

// 关闭密码弹窗
function closePasswordModal() {
    passwordModal.classList.remove('show');
}

// 关闭配置弹窗
function closeConfigModal() {
    configModal.classList.remove('show');
    configSuccess.style.display = 'none';
}

// 验证密码
function verifyPassword() {
    const pwd = adminPasswordInput.value;
    if (pwd === ADMIN_PASSWORD) {
        passwordModal.classList.remove('show');
        configModal.classList.add('show');
        configSuccess.style.display = 'none';
    } else {
        passwordError.textContent = '密码错误，请重试';
        passwordError.style.display = 'block';
    }
}

// 清除数据库请求
async function clearDatabase() {
    alert("暂未编写此功能");
    return;
    const btn = document.getElementById('clearDbBtn');
    btn.disabled = true;
    configSuccess.style.display = 'none';
    try {
        showFullscreenLoader();
        const resp = await fetch(BASE_URL + '/api/clear_db', { method: 'POST' });
        if (resp.ok) {
            configSuccess.textContent = '数据库已清除！';
            configSuccess.style.display = 'block';
            // 可选：刷新页面数据
            await loadDataAndRender();
        } else {
            configSuccess.textContent = '清除失败，请重试';
            configSuccess.style.display = 'block';
        }
    } catch (e) {
        configSuccess.textContent = '网络错误，请稍后重试';
        configSuccess.style.display = 'block';
    } finally {
        btn.disabled = false;
        hideFullscreenLoader();
    }
}