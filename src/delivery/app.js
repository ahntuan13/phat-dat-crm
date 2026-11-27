/* =====================================================================
   APP QUẢN LÝ GIAO HÀNG, HÓA ĐƠN & CÔNG NỢ (B2B Flow)
   Nghiệp vụ & giao diện lấy từ file thiết kế phat_dat.html.
   Thay đổi so với bản gốc:
   - Dữ liệu lưu qua src/delivery/data.js (Firestore dùng chung, hoặc localStorage ở chế độ cục bộ)
   - Icon Lucide & Tailwind được build sẵn (không tải CDN)
   - Mã đơn / mã công ty sinh không trùng, nhật ký ghi ngày giờ thật
   ===================================================================== */
import { renderIcons } from './icons.js';
import { saveState, confirmResetData } from './data.js';

const nowLabel = () => new Date().toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
let lastTs = 0;
/** Mốc thời gian tăng dần (nhiều nhật ký tạo cùng 1 mili-giây vẫn đúng thứ tự) */
const nextTs = () => (lastTs = Math.max(Date.now(), lastTs + 1));
function uniqueId(prefix, gen, list) {
    let id;
    do { id = prefix + gen(); } while (list.some(x => x.id === id));
    return id;
}

let companies = [];
let orders = [];
let activities = [];

let globalCompanyFilter = 'ALL';
let orderStatusFilter = 'ALL';
let activityTypeFilter = 'ALL';
let activeActivityHighlightId = null;
let currentPrintOrderId = null;

// --- 1. SAMPLE DATA (4 REALISTIC VIETNAMESE B2B COMPANIES) ---
export const sampleCompanies = [
    {
        id: 'COMP-AP',
        shortName: 'An Phát',
        color: '#0077FF',
        name: 'Công ty TNHH Xây dựng An Phát',
        taxCode: '0314589210',
        contact: 'Anh Hoàng Tuấn (Chỉ huy trưởng)',
        phone: '0903 888 999',
        address: 'KCN Tân Bình, Quận Tân Phú, TP. Hồ Chí Minh',
        creditLimit: 250000000
    },
    {
        id: 'COMP-ML',
        shortName: 'Minh Long',
        color: '#10B981',
        name: 'Công ty CP Cơ điện Minh Long',
        taxCode: '0311223344',
        contact: 'Chị Thanh Thảo (Kế toán trưởng)',
        phone: '0918 456 789',
        address: 'Đường số 8, KCN VSIP 1, Thuận An, Bình Dương',
        creditLimit: 200000000
    },
    {
        id: 'COMP-DN',
        shortName: 'Đại Nam',
        color: '#F59E0B',
        name: 'Công ty TNHH Thương mại Đại Nam',
        taxCode: '3602987654',
        contact: 'Chị Ngọc Mai (Phụ trách vật tư)',
        phone: '0937 654 321',
        address: 'KCN Amata, TP. Biên Hòa, Đồng Nai',
        creditLimit: 180000000
    },
    {
        id: 'COMP-TT',
        shortName: 'Tân Tiến',
        color: '#6366F1',
        name: 'Công ty CP Công nghệ Tân Tiến',
        taxCode: '0108976543',
        contact: 'Anh Đức Minh (Giám đốc dự án)',
        phone: '0988 234 567',
        address: 'Tầng 12, Tòa nhà Viettel, Cầu Giấy, Hà Nội',
        creditLimit: 150000000
    }
];

export const sampleOrders = [
    {
        id: 'DH-2601',
        companyId: 'COMP-AP',
        title: 'Cung cấp thép hình & vật tư công trình Q7',
        date: '2026-11-20',
        dueDate: '2026-12-10',
        status: 'DELIVERED', // Giao trước - Chờ xuất HĐ
        progress: 65,
        timelineStart: 1, // col 1..7
        timelineSpan: 3,
        deliveryDate: '2026-11-23',
        deliveryNote: 'PXK-2026/118',
        invoiceNumber: '',
        invoiceDate: '',
        paidAmount: 0,
        note: 'Đã giao hàng tại công trình An Phát, khách hẹn cuối tháng gộp xuất hóa đơn VAT.',
        items: [
            { name: 'Thép hộp mạ kẽm Hòa Phát 50x50x2.0mm', unit: 'Cây', qty: 140, price: 380000, vat: 8 },
            { name: 'Que hàn chịu lực Kiswel 3.2mm', unit: 'Thùng', qty: 18, price: 650000, vat: 8 }
        ]
    },
    {
        id: 'DH-2602',
        companyId: 'COMP-ML',
        title: 'Tủ điện phân phối & Cáp động lực Cadivi',
        date: '2026-11-16',
        dueDate: '2026-12-05',
        status: 'INVOICED', // Đã xuất HĐ - Nợ 1 phần
        progress: 82,
        timelineStart: 2,
        timelineSpan: 3,
        deliveryDate: '2026-11-19',
        deliveryNote: 'PXK-2026/112',
        invoiceNumber: '0000492',
        invoiceDate: '2026-11-24',
        paidAmount: 45000000,
        note: 'Đã xuất HĐ VAT #0000492. Khách đã thanh toán 45tr đợt 1.',
        items: [
            { name: 'Cáp đồng bọc PVC Cadivi CXV 4x50mm2', unit: 'Mét', qty: 180, price: 420000, vat: 8 },
            { name: 'Vỏ tủ điện công nghiệp sơn tĩnh điện 1200x800', unit: 'Cái', qty: 4, price: 4800000, vat: 8 }
        ]
    },
    {
        id: 'DH-2603',
        companyId: 'COMP-DN',
        title: 'Lô bao bì carton & màng co nhiệt đợt 2',
        date: '2026-11-22',
        dueDate: '2026-12-15',
        status: 'DELIVERED', // Giao trước - Chờ xuất HĐ
        progress: 60,
        timelineStart: 4,
        timelineSpan: 3,
        deliveryDate: '2026-11-25',
        deliveryNote: 'PXK-2026/124',
        invoiceNumber: '',
        invoiceDate: '',
        paidAmount: 0,
        note: 'Thủ kho Đại Nam đã ký nhận đủ hàng. Chờ kế toán đối chiếu để xuất HĐ.',
        items: [
            { name: 'Thùng carton 5 lớp in offset Đại Nam', unit: 'Cái', qty: 3000, price: 13500, vat: 8 },
            { name: 'Màng co nhiệt POF 19mic khổ 450mm', unit: 'Cuộn', qty: 25, price: 1150000, vat: 8 }
        ]
    },
    {
        id: 'DH-2604',
        companyId: 'COMP-TT',
        title: 'Hạ tầng mạng & Server Cisco văn phòng mới',
        date: '2026-11-25',
        dueDate: '2026-12-20',
        status: 'QUOTATION', // Mới báo giá
        progress: 30,
        timelineStart: 3,
        timelineSpan: 3,
        deliveryDate: '',
        deliveryNote: '',
        invoiceNumber: '',
        invoiceDate: '',
        paidAmount: 0,
        note: 'Đã gửi bảng báo giá chi tiết, chờ Giám đốc Tân Tiến ký duyệt giao hàng.',
        items: [
            { name: 'Router Cisco Business RV340 Dual WAN', unit: 'Bộ', qty: 3, price: 7800000, vat: 10 },
            { name: 'Switch Aruba 24-Port PoE+ Managed', unit: 'Bộ', qty: 2, price: 14500000, vat: 10 }
        ]
    },
    {
        id: 'DH-2605',
        companyId: 'COMP-AP',
        title: 'Máy hàn TIG & Thiết bị bảo hộ lao động',
        date: '2026-11-05',
        dueDate: '2026-11-22',
        status: 'PAID', // Đã tất toán
        progress: 100,
        timelineStart: 1,
        timelineSpan: 2,
        deliveryDate: '2026-11-08',
        deliveryNote: 'PXK-2026/098',
        invoiceNumber: '0000465',
        invoiceDate: '2026-11-12',
        paidAmount: 52920000,
        note: 'Hoàn tất 100% quy trình và đã tất toán qua Vietcombank.',
        items: [
            { name: 'Máy hàn điện tử Jasic TIG 250S', unit: 'Máy', qty: 7, price: 7000000, vat: 8 }
        ]
    },
    {
        id: 'DH-2606',
        companyId: 'COMP-ML',
        title: 'Biến tần Mitsubishi & Cảm biến công nghiệp',
        date: '2026-11-08',
        dueDate: '2026-11-25',
        status: 'PAID',
        progress: 100,
        timelineStart: 2,
        timelineSpan: 2,
        deliveryDate: '2026-11-10',
        deliveryNote: 'PXK-2026/102',
        invoiceNumber: '0000471',
        invoiceDate: '2026-11-15',
        paidAmount: 41040000,
        note: 'Đã tất toán đầy đủ.',
        items: [
            { name: 'Biến tần Mitsubishi FR-E720-3.7K', unit: 'Bộ', qty: 4, price: 9500000, vat: 8 }
        ]
    }
];

export const sampleActivities = [
    {
        id: 'ACT-1',
        type: 'DELIVERY',
        orderId: 'DH-2603',
        companyId: 'COMP-DN',
        title: 'Giao hàng trước • Phiếu PXK-2026/124',
        desc: 'Công ty Đại Nam đã nhận đủ hàng (74.790.000 ₫) - Chờ xuất HĐ VAT',
        time: 'Hôm nay, 10:15',
        completed: false
    },
    {
        id: 'ACT-2',
        type: 'INVOICE',
        orderId: 'DH-2602',
        companyId: 'COMP-ML',
        title: 'Xuất hóa đơn VAT #0000492 (Gồm 8% VAT)',
        desc: 'Cơ điện Minh Long • Đã xuất hóa đơn sau giao hàng, thu đợt 1 45.000.000 ₫',
        time: 'Hôm qua, 16:40',
        completed: true
    },
    {
        id: 'ACT-3',
        type: 'QUOTE',
        orderId: 'DH-2604',
        companyId: 'COMP-TT',
        title: 'Gửi Báo giá hạ tầng mạng #DH-2604',
        desc: 'Công ty Công nghệ Tân Tiến • Giá trị 57.640.000 ₫ đang chờ duyệt',
        time: 'Hôm qua, 14:20',
        completed: false
    },
    {
        id: 'ACT-4',
        type: 'DELIVERY',
        orderId: 'DH-2601',
        companyId: 'COMP-AP',
        title: 'Giao hàng trước • Phiếu PXK-2026/118',
        desc: 'Xây dựng An Phát • Đã giao 70.092.000 ₫ vật tư thép, hẹn xuất HĐ cuối tháng',
        time: '23/11/2026',
        completed: false
    },
    {
        id: 'ACT-5',
        type: 'PAYMENT',
        orderId: 'DH-2605',
        companyId: 'COMP-AP',
        title: 'Tất toán công nợ HĐ #0000465',
        desc: 'Xây dựng An Phát chuyển khoản đủ 52.920.000 ₫ qua Vietcombank',
        time: '20/11/2026',
        completed: true
    }
];

// --- 2. KHỞI ĐỘNG & LƯU TRỮ: xem src/delivery/data.js (localStorage hoặc Firestore) ---

// --- 3. HELPERS & CALCULATIONS ---
function formatVND(num) {
    return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(num || 0);
}

function formatCompactVND(num) {
    if (!num) return '0 ₫';
    if (num >= 1000000000) return (num / 1000000000).toFixed(2).replace(/\.00$/, '') + ' Tỷ';
    if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + ' Tr';
    return formatVND(num);
}

function formatDateVN(dateStr) {
    if (!dateStr) return '—';
    const p = dateStr.split('-');
    return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : dateStr;
}

function getTodayISO() {
    const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().split('T')[0];
}

function getCompany(id) {
    return companies.find(c => c.id === id) || { shortName: 'KH', name: 'Khách hàng', taxCode: '—', color: '#0077FF', creditLimit: 0 };
}

function calcOrderTotals(order) {
    let subtotal = 0, vatTotal = 0;
    (order.items || []).forEach(it => {
        const line = (Number(it.qty) || 0) * (Number(it.price) || 0);
        subtotal += line;
        vatTotal += line * ((Number(it.vat) || 0) / 100);
    });
    const grandTotal = Math.round(subtotal + vatTotal);
    const paid = Number(order.paidAmount) || 0;
    const remaining = Math.max(0, grandTotal - paid);
    return { subtotal, vatTotal, grandTotal, paid, remaining };
}

function getFilteredOrders() {
    if (globalCompanyFilter === 'ALL') return orders;
    return orders.filter(o => o.companyId === globalCompanyFilter);
}

function getFilteredActivities() {
    if (globalCompanyFilter === 'ALL') return activities;
    return activities.filter(a => a.companyId === globalCompanyFilter);
}

// --- 4. NAVIGATION & GLOBAL FILTER ---
function switchTab(tab) {
    document.querySelectorAll('.view-section').forEach(el => el.classList.add('hidden'));
    document.getElementById(`view-${tab}`).classList.remove('hidden');

    document.querySelectorAll('.nav-pill').forEach(btn => {
        btn.classList.remove('bg-[#0077FF]', 'text-white', 'shadow-pill', 'font-semibold');
        btn.classList.add('text-slate-600', 'hover:text-slate-900', 'hover:bg-slate-100', 'font-medium');
    });

    const activeBtn = document.getElementById(`nav-${tab}`);
    activeBtn.classList.remove('text-slate-600', 'hover:text-slate-900', 'hover:bg-slate-100', 'font-medium');
    activeBtn.classList.add('bg-[#0077FF]', 'text-white', 'shadow-pill', 'font-semibold');

    refreshAll();
}

function onGlobalCompanyFilterChange() {
    globalCompanyFilter = document.getElementById('global-company-filter').value;
    refreshAll();
}

function filterOrdersQuick(status) {
    switchTab('orders');
    setOrderStatusFilter(status);
}

// --- 5. DASHBOARD RENDERING (BENTO GRID) ---
function renderDashboard() {
    const list = getFilteredOrders();

    let quoteCount = 0, deliverCount = 0, invoiceCount = 0, paidCount = 0;
    let quoteSum = 0, unbilledSum = 0, invoicedDebtSum = 0, paidSum = 0;

    list.forEach(o => {
        const { grandTotal, paid, remaining } = calcOrderTotals(o);
        if (o.status === 'QUOTATION') {
            quoteCount++;
            quoteSum += grandTotal;
        } else if (o.status === 'DELIVERED') {
            deliverCount++;
            unbilledSum += grandTotal;
        } else if (o.status === 'INVOICED') {
            invoiceCount++;
            invoicedDebtSum += remaining;
            paidSum += paid;
        } else if (o.status === 'PAID') {
            paidCount++;
            paidSum += paid;
        }
    });

    const activeOrdersCount = quoteCount + deliverCount + invoiceCount;
    document.getElementById('dash-active-orders-count').textContent = activeOrdersCount;

    // Blue Card 3 White Pill Progress Bars
    const maxStepCount = Math.max(1, quoteCount, deliverCount, invoiceCount + paidCount);
    document.getElementById('blue-count-quote').textContent = `${quoteCount} đơn`;
    document.getElementById('blue-bar-quote').style.width = `${Math.max(48, Math.round((quoteCount / maxStepCount) * 100))}%`;

    document.getElementById('blue-count-deliver').textContent = `${deliverCount} đơn`;
    document.getElementById('blue-bar-deliver').style.width = `${Math.max(55, Math.round((deliverCount / maxStepCount) * 100))}%`;

    document.getElementById('blue-count-invoice').textContent = `${invoiceCount + paidCount} đơn`;
    document.getElementById('blue-bar-invoice').style.width = `${Math.max(52, Math.round(((invoiceCount + paidCount) / maxStepCount) * 100))}%`;

    // Company Avatars in Timeline Header
    document.getElementById('header-company-avatars').innerHTML = companies.slice(0, 4).map(c => `
        <div onclick="selectCompanyFilter('${c.id}')" title="${c.name}" class="w-8 h-8 rounded-full border-2 border-white text-white text-[11px] font-bold flex items-center justify-center cursor-pointer hover:scale-110 transition shadow-sm" style="background:${c.color}">
            ${c.shortName.substring(0, 2).toUpperCase()}
        </div>
    `).join('');

    // Render Interactive Dotted Timeline Pills
    renderTimelinePills(list);

    // Right Top Card: Debt & Cashflow Status (3 Striped Progress Bars)
    const totalFlowValue = paidSum + invoicedDebtSum + unbilledSum;
    const collectionRate = totalFlowValue > 0 ? Math.round(((paidSum + invoicedDebtSum * 0.5) / totalFlowValue) * 100) : 76;

    document.getElementById('debt-collection-rate').textContent = `${collectionRate}%`;
    document.getElementById('amount-paid-label').textContent = formatVND(paidSum);
    document.getElementById('amount-invoiced-label').textContent = formatVND(invoicedDebtSum);
    document.getElementById('amount-unbilled-label').textContent = formatVND(unbilledSum);

    const pctPaid = totalFlowValue > 0 ? Math.round((paidSum / totalFlowValue) * 100) : 0;
    const pctInvoiced = totalFlowValue > 0 ? Math.round((invoicedDebtSum / totalFlowValue) * 100) : 0;
    const pctUnbilled = totalFlowValue > 0 ? Math.round((unbilledSum / totalFlowValue) * 100) : 0;

    document.getElementById('pct-paid').textContent = `${pctPaid}%`;
    document.getElementById('bar-paid').style.width = `${Math.max(18, pctPaid)}%`;

    document.getElementById('pct-invoiced').textContent = `${pctInvoiced}%`;
    document.getElementById('bar-invoiced').style.width = `${Math.max(18, pctInvoiced)}%`;

    document.getElementById('pct-unbilled').textContent = `${pctUnbilled}%`;
    document.getElementById('bar-unbilled').style.width = `${Math.max(18, pctUnbilled)}%`;

    // Bottom Left Card: Semi-Circle Gauge (Payment Performance)
    const totalOrders = Math.max(1, list.length);
    const completedRatio = Math.round(((paidCount + invoiceCount * 0.6) / totalOrders) * 100);
    document.getElementById('gauge-center-pct').textContent = `${completedRatio}%`;

    // Arc length of semi-circle path (r=105 -> pi*105 ≈ 330)
    const arcTotal = 330;
    const blueFill = Math.round(arcTotal * (paidCount / totalOrders));
    const greenFill = Math.round(arcTotal * ((paidCount + invoiceCount + deliverCount) / totalOrders));

    document.getElementById('gauge-arc-blue').style.strokeDashoffset = Math.max(0, arcTotal - blueFill);
    document.getElementById('gauge-arc-emerald').style.strokeDashoffset = Math.max(0, arcTotal - greenFill);

    document.getElementById('stat-count-paid').textContent = paidCount;
    document.getElementById('stat-count-unbilled').textContent = deliverCount;
    document.getElementById('stat-count-quote').textContent = quoteCount;

    // Bottom Middle Card: Activity Log
    renderDashboardActivityLog();

    // Bottom Right Top Card: Sparkline Bars
    renderSparklineInsights();

    // Bottom Right Bottom Card: Total Receivable Monospace Tracker
    const totalReceivable = unbilledSum + invoicedDebtSum;
    document.getElementById('total-receivable-mono').textContent = formatVND(totalReceivable);
    document.getElementById('receivable-sub-breakdown').textContent = `Chờ HĐ: ${formatCompactVND(unbilledSum)} • Nợ HĐ: ${formatCompactVND(invoicedDebtSum)}`;

    // Notification Bell Dot
    document.getElementById('bell-dot').classList.toggle('hidden', deliverCount === 0);
}

function renderTimelinePills(list) {
    const canvas = document.getElementById('timeline-canvas');
    // Keep vertical blue line
    let html = `<div class="absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-[#0077FF]/35 pointer-events-none z-0"></div>`;

    const displayOrders = list.slice(0, 4);
    if (displayOrders.length === 0) {
        html += `<div class="text-center text-xs text-slate-400 my-auto z-10">Chưa có đơn hàng nào cho công ty này</div>`;
        canvas.innerHTML = html;
        return;
    }

    displayOrders.forEach((order, idx) => {
        const comp = getCompany(order.companyId);
        const { grandTotal } = calcOrderTotals(order);

        // Positioning mimics the staggered horizontal pills in the reference image
        const leftOffsets = ['8%', '24%', '42%', '14%'];
        const leftPos = leftOffsets[idx % leftOffsets.length];

        const isBlueHighlight = order.status === 'DELIVERED' || order.status === 'INVOICED';
        const nextAction = order.status === 'QUOTATION' ? 'DELIVER' : (order.status === 'DELIVERED' ? 'INVOICE' : (order.status === 'INVOICED' ? 'PAYMENT' : 'PRINT'));
        const statusShort = order.status === 'QUOTATION' ? 'Báo giá' : (order.status === 'DELIVERED' ? 'Giao trước • Chờ HĐ' : (order.status === 'INVOICED' ? `HĐ #${order.invoiceNumber}` : 'Đã tất toán'));

        const clickHandler = nextAction === 'PRINT'
            ? `openPrintPreview('${order.id}')`
            : `openWorkflowModal('${order.id}', '${nextAction}')`;

        if (idx === 1 || order.status === 'INVOICED') {
            // Vibrant Blue Active Pill (Like "Web Design - 7 hours" in reference)
            html += `
                <div onclick="${clickHandler}" style="margin-left: ${leftPos};" class="relative z-10 inline-flex items-center justify-between gap-3 bg-[#0077FF] hover:bg-[#005ED1] text-white rounded-full p-1.5 pr-3 shadow-pill cursor-pointer transition hover:scale-[1.02] max-w-[270px]">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-8 h-8 rounded-full bg-white text-[#0077FF] font-extrabold text-[11px] flex items-center justify-center flex-shrink-0">
                            ${comp.shortName.substring(0, 2).toUpperCase()}
                        </div>
                        <div class="min-w-0 leading-tight">
                            <div class="text-xs font-bold truncate">${comp.shortName} • ${order.id}</div>
                            <div class="text-[10px] text-blue-100 truncate">${statusShort} (${formatCompactVND(grandTotal)})</div>
                        </div>
                    </div>
                    <div class="w-6 h-6 rounded-full bg-white text-[#0077FF] flex items-center justify-center flex-shrink-0">
                        <i data-lucide="check" class="w-3.5 h-3.5 stroke-[3]"></i>
                    </div>
                </div>
            `;
        } else {
            // Clean White Pill with Dark Progress Badge (Like "Mobile app 88%" / "UX Kit 57%" in reference)
            html += `
                <div onclick="${clickHandler}" style="margin-left: ${leftPos};" class="relative z-10 inline-flex items-center justify-between gap-3 bg-white hover:bg-slate-50 border border-slate-200/90 text-slate-800 rounded-full p-1.5 pr-2 shadow-sm cursor-pointer transition hover:scale-[1.02] max-w-[275px]">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <div class="w-8 h-8 rounded-full text-white font-bold text-[11px] flex items-center justify-center flex-shrink-0" style="background:${comp.color}">
                            ${comp.shortName.substring(0, 2).toUpperCase()}
                        </div>
                        <div class="min-w-0 leading-tight">
                            <div class="text-xs font-bold text-slate-900 truncate">${comp.shortName} • ${order.id}</div>
                            <div class="text-[10px] text-slate-400 font-medium truncate">${statusShort} • ${formatCompactVND(grandTotal)}</div>
                        </div>
                    </div>
                    <span class="px-2 py-1 rounded-full bg-slate-900 text-white text-[10px] font-bold flex-shrink-0">
                        ${order.progress}%
                    </span>
                </div>
            `;
        }
    });

    canvas.innerHTML = html;
}

function setActivityFilter(type) {
    activityTypeFilter = type;
    document.querySelectorAll('.act-filter-pill').forEach(btn => {
        if (btn.dataset.actFilter === type) {
            btn.classList.remove('bg-slate-100', 'text-slate-600');
            btn.classList.add('bg-slate-900', 'text-white');
        } else {
            btn.classList.remove('bg-slate-900', 'text-white');
            btn.classList.add('bg-slate-100', 'text-slate-600');
        }
    });
    renderDashboardActivityLog();
}

function renderDashboardActivityLog() {
    const container = document.getElementById('dashboard-activity-list');
    let list = getFilteredActivities();

    if (activityTypeFilter !== 'ALL') {
        list = list.filter(a => a.type === activityTypeFilter);
    }

    document.getElementById('activity-total-label').textContent = `${list.length} nhật ký giao hàng & hóa đơn`;

    if (list.length === 0) {
        container.innerHTML = `<div class="text-center py-8 text-xs text-slate-400">Không có nhật ký nào trong mục này</div>`;
        return;
    }

    container.innerHTML = list.slice(0, 6).map(act => {
        const isSelected = act.id === activeActivityHighlightId;
        const iconMap = {
            DELIVERY: { icon: 'truck', bg: 'bg-amber-50 text-amber-600' },
            INVOICE: { icon: 'file-check-2', bg: 'bg-blue-50 text-[#0077FF]' },
            PAYMENT: { icon: 'badge-check', bg: 'bg-emerald-50 text-emerald-600' },
            QUOTE: { icon: 'file-text', bg: 'bg-slate-100 text-slate-600' }
        };
        const style = iconMap[act.type] || iconMap.QUOTE;

        const cardClasses = isSelected
            ? 'bg-white rounded-2xl p-3 shadow-float border border-blue-100 scale-[1.01]'
            : 'hover:bg-slate-50/90 rounded-2xl p-2.5 border border-transparent';

        const iconBoxClasses = isSelected
            ? 'bg-[#0077FF] text-white shadow-sm'
            : style.bg;

        const rightButton = act.completed || isSelected
            ? `<button onclick="event.stopPropagation(); toggleActivityComplete('${act.id}')" class="w-7 h-7 rounded-full ${act.completed ? 'bg-[#10B981] text-white' : 'bg-emerald-100 text-[#10B981]'} flex items-center justify-center flex-shrink-0 transition" title="Đánh dấu hoàn tất">
                <i data-lucide="check" class="w-3.5 h-3.5 stroke-[3]"></i>
               </button>`
            : `<button onclick="event.stopPropagation(); toggleActivityComplete('${act.id}')" class="w-7 h-7 rounded-full bg-slate-100 hover:bg-emerald-100 text-slate-300 hover:text-emerald-600 flex items-center justify-center flex-shrink-0 transition" title="Xác nhận xong">
                <i data-lucide="check" class="w-3.5 h-3.5"></i>
               </button>`;

        return `
            <div onclick="selectActivityItem('${act.id}', '${act.orderId || ''}')" class="${cardClasses} flex items-center justify-between gap-3 cursor-pointer transition-all">
                <div class="flex items-center gap-3 min-w-0">
                    <div class="w-9 h-9 rounded-full ${iconBoxClasses} flex items-center justify-center flex-shrink-0 transition">
                        <i data-lucide="${style.icon}" class="w-4 h-4"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="text-xs font-bold text-slate-900 truncate">${act.title}</div>
                        <div class="text-[11px] text-slate-400 truncate mt-0.5">${act.desc}</div>
                    </div>
                </div>
                ${rightButton}
            </div>
        `;
    }).join('');
}

function selectActivityItem(actId, orderId) {
    activeActivityHighlightId = actId;
    renderDashboardActivityLog();
    if (orderId && orders.some(o => o.id === orderId)) {
        openPrintPreview(orderId);
    }
}

function toggleActivityComplete(actId) {
    const act = activities.find(a => a.id === actId);
    if (act) {
        act.completed = !act.completed;
        saveState();
        renderDashboardActivityLog();
        renderFullActivityView();
    }
}

function renderSparklineInsights() {
    const heights = [28, 45, 36, 62, 50, 85, 70, 95, 55, 78, 42, 68, 88, 60, 35, 48, 30, 52, 40, 26];
    document.getElementById('sparkline-bars').innerHTML = heights.map((h, i) => {
        const isActive = i < 12;
        return `<div class="flex-1 rounded-full transition-all duration-500 ${isActive ? 'bg-[#0077FF]' : 'bg-slate-200'}" style="height: ${h}%"></div>`;
    }).join('');

    document.getElementById('top-client-avatars').innerHTML = companies.slice(0, 3).map(c => `
        <div class="w-7 h-7 rounded-full border-2 border-white text-white text-[10px] font-bold flex items-center justify-center" style="background:${c.color}">
            ${c.shortName.substring(0, 2).toUpperCase()}
        </div>
    `).join('');
    document.getElementById('top-client-label').textContent = `${companies.length} Công ty khách hàng`;
}

// --- 6. COMPANIES VIEW ---
function renderCompaniesView() {
    const grid = document.getElementById('companies-grid');
    const q = (document.getElementById('company-search-input')?.value || '').toLowerCase().trim();

    const filtered = companies.filter(c =>
        !q || c.name.toLowerCase().includes(q) || c.taxCode.includes(q) || (c.contact || '').toLowerCase().includes(q)
    );

    grid.innerHTML = filtered.map(comp => {
        const compOrders = orders.filter(o => o.companyId === comp.id);
        let unbilled = 0, debt = 0, totalBought = 0;

        compOrders.forEach(o => {
            const { grandTotal, remaining } = calcOrderTotals(o);
            totalBought += grandTotal;
            if (o.status === 'DELIVERED') unbilled += grandTotal;
            if (o.status === 'INVOICED') debt += remaining;
        });

        const exposure = unbilled + debt;
        const pct = comp.creditLimit > 0 ? Math.min(100, Math.round((exposure / comp.creditLimit) * 100)) : 0;

        return `
            <div class="bg-white rounded-[24px] p-5 shadow-bento border border-slate-200/70 flex flex-col justify-between hover:shadow-float transition">
                <div>
                    <div class="flex items-start justify-between gap-2">
                        <div class="w-11 h-11 rounded-full text-white font-extrabold text-sm flex items-center justify-center shadow-sm" style="background:${comp.color}">
                            ${comp.shortName.substring(0, 2).toUpperCase()}
                        </div>
                        <div class="flex gap-1">
                            <button onclick="openCompanyModal('${comp.id}')" class="w-8 h-8 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-400 hover:text-[#0077FF]" title="Sửa công ty">
                                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                            </button>
                            <button onclick="deleteCompany('${comp.id}')" class="w-8 h-8 rounded-full hover:bg-rose-50 flex items-center justify-center text-slate-400 hover:text-rose-600" title="Xóa công ty">
                                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                            </button>
                        </div>
                    </div>

                    <h3 class="text-base font-bold text-slate-900 mt-3 line-clamp-2">${comp.name}</h3>
                    <div class="text-xs font-bold text-[#0077FF] mt-1">MST: ${comp.taxCode}</div>

                    <div class="mt-3 pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-500">
                        <div class="flex items-center gap-2"><i data-lucide="user" class="w-3.5 h-3.5 text-slate-400"></i><span class="truncate">${comp.contact || '—'}</span></div>
                        <div class="flex items-center gap-2"><i data-lucide="phone" class="w-3.5 h-3.5 text-slate-400"></i><span>${comp.phone || '—'}</span></div>
                        <div class="flex items-start gap-2"><i data-lucide="map-pin" class="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0"></i><span class="line-clamp-2">${comp.address || '—'}</span></div>
                    </div>
                </div>

                <div class="mt-4 pt-3 border-t border-slate-100 space-y-3">
                    <div class="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl text-xs">
                        <div>
                            <span class="text-slate-400 block text-[11px]">Giao trước (Chờ HĐ)</span>
                            <span class="font-bold text-amber-600">${formatCompactVND(unbilled)}</span>
                        </div>
                        <div>
                            <span class="text-slate-400 block text-[11px]">Nợ hóa đơn VAT</span>
                            <span class="font-bold text-rose-600">${formatCompactVND(debt)}</span>
                        </div>
                    </div>

                    <div>
                        <div class="flex justify-between text-[11px] font-semibold mb-1">
                            <span class="text-slate-500">Hạn mức nợ (${pct}%)</span>
                            <span class="text-slate-800">${formatCompactVND(comp.creditLimit)}</span>
                        </div>
                        <div class="striped-track h-2.5 rounded-full overflow-hidden">
                            <div class="h-full rounded-full ${pct > 80 ? 'bg-rose-500' : 'bg-[#0077FF]'}" style="width:${pct}%"></div>
                        </div>
                    </div>

                    <button onclick="selectCompanyFilter('${comp.id}'); switchTab('orders');" class="w-full py-2.5 rounded-full bg-slate-900 hover:bg-[#0077FF] text-white text-xs font-bold transition">
                        Xem ${compOrders.length} đơn hàng &rarr;
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function selectCompanyFilter(companyId) {
    globalCompanyFilter = companyId;
    document.getElementById('global-company-filter').value = companyId;
    refreshAll();
}

// --- 7. ORDERS & QUOTATIONS VIEW ---
function setOrderStatusFilter(status) {
    orderStatusFilter = status;
    document.querySelectorAll('.ord-filter-pill').forEach(btn => {
        if (btn.dataset.ordFilter === status) {
            btn.classList.add('ring-2', 'ring-[#0077FF]', 'ring-offset-1');
        } else {
            btn.classList.remove('ring-2', 'ring-[#0077FF]', 'ring-offset-1');
        }
    });
    renderOrdersView();
}

function renderOrdersView() {
    const tbody = document.getElementById('orders-table-body');
    const q = (document.getElementById('order-search-input')?.value || '').toLowerCase().trim();

    const list = getFilteredOrders().filter(o => {
        if (orderStatusFilter !== 'ALL' && o.status !== orderStatusFilter) return false;
        if (q) {
            const comp = getCompany(o.companyId);
            const text = `${o.id} ${o.title} ${o.deliveryNote} ${o.invoiceNumber} ${comp.name}`.toLowerCase();
            if (!text.includes(q)) return false;
        }
        return true;
    });

    if (list.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="py-10 text-center text-xs text-slate-400">Không tìm thấy đơn hàng nào phù hợp.</td></tr>`;
        return;
    }

    tbody.innerHTML = list.map(order => {
        const comp = getCompany(order.companyId);
        const { grandTotal, paid, remaining } = calcOrderTotals(order);

        const statusPills = {
            QUOTATION: `<span class="px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700">1. Báo giá</span>`,
            DELIVERED: `<span class="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">2. Giao trước - Chờ HĐ</span>`,
            INVOICED: `<span class="px-3 py-1 rounded-full text-[11px] font-bold bg-blue-100 text-[#0077FF]">3. Đã xuất HĐ - Nợ</span>`,
            PAID: `<span class="px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-700">4. Đã tất toán</span>`
        };

        let nextBtn = '';
        if (order.status === 'QUOTATION') {
            nextBtn = `<button onclick="openWorkflowModal('${order.id}', 'DELIVER')" class="px-3.5 py-1.5 rounded-full bg-[#0077FF] hover:bg-[#005ED1] text-white text-xs font-bold shadow-sm transition">Giao hàng trước</button>`;
        } else if (order.status === 'DELIVERED') {
            nextBtn = `<button onclick="openWorkflowModal('${order.id}', 'INVOICE')" class="px-3.5 py-1.5 rounded-full bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold shadow-sm transition">Xuất hóa đơn sau</button>`;
        } else if (order.status === 'INVOICED') {
            nextBtn = `<button onclick="openWorkflowModal('${order.id}', 'PAYMENT')" class="px-3.5 py-1.5 rounded-full bg-[#10B981] hover:bg-emerald-600 text-white text-xs font-bold shadow-sm transition">Thu tiền công nợ</button>`;
        } else {
            nextBtn = `<span class="text-xs font-bold text-emerald-600">Hoàn tất 100%</span>`;
        }

        return `
            <tr class="hover:bg-slate-50/90 transition">
                <td class="py-4 px-4">
                    <div class="font-bold text-slate-900">${order.id}</div>
                    <div class="text-[11px] text-slate-400">${formatDateVN(order.date)}</div>
                </td>
                <td class="py-4 px-4">
                    <div class="font-bold text-slate-800">${comp.name}</div>
                    <div class="text-[11px] text-slate-500 truncate max-w-[230px]">${order.title}</div>
                </td>
                <td class="py-4 px-4 text-xs space-y-0.5">
                    <div class="text-slate-600">Giao kho: <b>${order.deliveryNote || 'Chưa giao'}</b></div>
                    <div class="text-[#0077FF]">HĐ VAT: <b>${order.invoiceNumber ? '#' + order.invoiceNumber : 'Chưa xuất HĐ'}</b></div>
                </td>
                <td class="py-4 px-4 text-right font-bold text-slate-900">${formatVND(grandTotal)}</td>
                <td class="py-4 px-4 text-right font-bold ${remaining > 0 ? 'text-rose-600' : 'text-slate-400'}">${formatVND(remaining)}</td>
                <td class="py-4 px-4">${statusPills[order.status]}</td>
                <td class="py-4 px-4 text-right">
                    <div class="flex items-center justify-end gap-1.5">
                        ${nextBtn}
                        <button onclick="openPrintPreview('${order.id}')" title="In chứng từ A4" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-[#0077FF] flex items-center justify-center transition">
                            <i data-lucide="printer" class="w-3.5 h-3.5"></i>
                        </button>
                        <button onclick="openOrderModal('${order.id}')" title="Sửa đơn" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-amber-50 text-slate-600 hover:text-amber-600 flex items-center justify-center transition">
                            <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
                        </button>
                        <button onclick="deleteOrder('${order.id}')" title="Xóa đơn" class="w-8 h-8 rounded-full bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 flex items-center justify-center transition">
                            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
                        </button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// --- 8. INVOICES & RECEIVABLES VIEW ---
function renderInvoicesView() {
    const list = getFilteredOrders();
    const unbilled = list.filter(o => o.status === 'DELIVERED');
    const invoiced = list.filter(o => o.status === 'INVOICED');

    document.getElementById('unbilled-badge-count').textContent = `${unbilled.length} đơn`;
    document.getElementById('invoiced-badge-count').textContent = `${invoiced.length} HĐ`;

    document.getElementById('unbilled-orders-list').innerHTML = unbilled.length === 0
        ? `<div class="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">Không có đơn giao trước nào đang chờ xuất hóa đơn.</div>`
        : unbilled.map(o => {
            const comp = getCompany(o.companyId);
            const { grandTotal } = calcOrderTotals(o);
            return `
                <div class="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div class="text-xs font-bold text-slate-900">${o.id} • ${comp.name}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">Phiếu giao: <b>${o.deliveryNote}</b> (${formatDateVN(o.deliveryDate)})</div>
                        <div class="text-sm font-extrabold text-amber-700 mt-1">${formatVND(grandTotal)}</div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="openPrintPreview('${o.id}')" class="px-3 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50">In BB Giao</button>
                        <button onclick="openWorkflowModal('${o.id}', 'INVOICE')" class="px-4 py-2 rounded-full bg-[#F59E0B] hover:bg-amber-600 text-white text-xs font-bold shadow-sm">Xuất HĐ VAT</button>
                    </div>
                </div>
            `;
        }).join('');

    document.getElementById('invoiced-orders-list').innerHTML = invoiced.length === 0
        ? `<div class="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-2xl">Không có hóa đơn VAT nào đang nợ.</div>`
        : invoiced.map(o => {
            const comp = getCompany(o.companyId);
            const { grandTotal, paid, remaining } = calcOrderTotals(o);
            return `
                <div class="p-4 rounded-2xl bg-blue-50/50 border border-blue-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <div class="text-xs font-bold text-slate-900">HĐ #${o.invoiceNumber} • ${comp.name}</div>
                        <div class="text-[11px] text-slate-500 mt-0.5">Xuất ngày: ${formatDateVN(o.invoiceDate)} • Đã thu: ${formatVND(paid)}</div>
                        <div class="text-sm font-extrabold text-rose-600 mt-1">Còn nợ: ${formatVND(remaining)}</div>
                    </div>
                    <div class="flex items-center gap-2">
                        <button onclick="openPrintPreview('${o.id}')" class="px-3 py-2 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50">Đề nghị TT</button>
                        <button onclick="openWorkflowModal('${o.id}', 'PAYMENT')" class="px-4 py-2 rounded-full bg-[#0077FF] hover:bg-[#005ED1] text-white text-xs font-bold shadow-pill">Thu tiền</button>
                    </div>
                </div>
            `;
        }).join('');
}

// --- 9. FULL ACTIVITY LOG VIEW ---
function renderFullActivityView() {
    const container = document.getElementById('full-activity-timeline');
    const q = (document.getElementById('activity-search-input')?.value || '').toLowerCase().trim();

    const list = getFilteredActivities().filter(a => {
        if (!q) return true;
        const comp = getCompany(a.companyId);
        return `${a.title} ${a.desc} ${comp.name}`.toLowerCase().includes(q);
    });

    container.innerHTML = list.map(act => {
        const comp = getCompany(act.companyId);
        const badgeColors = {
            DELIVERY: 'bg-amber-100 text-amber-800',
            INVOICE: 'bg-blue-100 text-[#0077FF]',
            PAYMENT: 'bg-emerald-100 text-emerald-700',
            QUOTE: 'bg-slate-100 text-slate-700'
        };
        const labels = { DELIVERY: 'Giao hàng trước', INVOICE: 'Xuất hóa đơn VAT', PAYMENT: 'Thu hồi công nợ', QUOTE: 'Báo giá' };

        return `
            <div class="p-4 rounded-2xl bg-slate-50/70 hover:bg-white border border-slate-200/70 hover:shadow-float transition flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3.5">
                    <div class="w-10 h-10 rounded-full text-white font-bold text-xs flex items-center justify-center flex-shrink-0" style="background:${comp.color}">
                        ${comp.shortName.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                        <div class="flex items-center gap-2">
                            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold ${badgeColors[act.type]}">${labels[act.type]}</span>
                            <span class="text-xs font-bold text-slate-900">${act.title}</span>
                        </div>
                        <div class="text-xs text-slate-500 mt-1">${act.desc}</div>
                    </div>
                </div>
                <div class="flex items-center gap-3 ml-auto">
                    <span class="text-[11px] font-semibold text-slate-400">${act.time}</span>
                    ${act.orderId ? `<button onclick="openPrintPreview('${act.orderId}')" class="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 hover:border-[#0077FF] text-xs font-bold text-slate-700 hover:text-[#0077FF] transition">In chứng từ</button>` : ''}
                </div>
            </div>
        `;
    }).join('');
}

// --- 10. MODALS & WORKFLOW TRANSITIONS ---
function openWorkflowModal(orderId, actionType) {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const comp = getCompany(order.companyId);
    const { grandTotal, remaining } = calcOrderTotals(order);

    document.getElementById('wf-order-id').value = order.id;
    document.getElementById('wf-action-type').value = actionType;
    document.getElementById('wf-order-code').textContent = order.id;
    document.getElementById('wf-company-name').textContent = comp.name;
    document.getElementById('wf-total-amount').textContent = formatVND(grandTotal);

    document.getElementById('wf-fields-delivery').classList.add('hidden');
    document.getElementById('wf-fields-invoice').classList.add('hidden');
    document.getElementById('wf-fields-payment').classList.add('hidden');

    const today = getTodayISO();

    if (actionType === 'DELIVER') {
        document.getElementById('wf-modal-title').textContent = 'Giao hàng trước (Tạo phiếu xuất kho)';
        document.getElementById('wf-fields-delivery').classList.remove('hidden');
        document.getElementById('wf-delivery-date').value = today;
        document.getElementById('wf-delivery-note').value = `PXK-${new Date().getFullYear()}/${Math.floor(130 + Math.random() * 800)}`;
    } else if (actionType === 'INVOICE') {
        document.getElementById('wf-modal-title').textContent = 'Xuất Hóa đơn VAT (Sau giao hàng)';
        document.getElementById('wf-fields-invoice').classList.remove('hidden');
        document.getElementById('wf-invoice-number').value = `0000${Math.floor(500 + Math.random() * 490)}`;
        document.getElementById('wf-invoice-date').value = today;
        const due = new Date(); due.setDate(due.getDate() + 15);
        document.getElementById('wf-invoice-due').value = due.toISOString().split('T')[0];
    } else if (actionType === 'PAYMENT') {
        document.getElementById('wf-modal-title').textContent = 'Ghi nhận Thu tiền Công nợ';
        document.getElementById('wf-fields-payment').classList.remove('hidden');
        document.getElementById('wf-remaining-debt').textContent = formatVND(remaining);
        document.getElementById('wf-pay-amount').value = remaining;
        document.getElementById('wf-pay-date').value = today;
        document.getElementById('wf-pay-method').value = 'Chuyển khoản ngân hàng';
    }

    document.getElementById('workflow-modal').classList.remove('hidden');
    renderIcons();
}

function submitWorkflowTransition() {
    const orderId = document.getElementById('wf-order-id').value;
    const actionType = document.getElementById('wf-action-type').value;
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const comp = getCompany(order.companyId);
    const { grandTotal, remaining } = calcOrderTotals(order);

    if (actionType === 'DELIVER') {
        const delDate = document.getElementById('wf-delivery-date').value;
        const delNote = document.getElementById('wf-delivery-note').value.trim();
        if (!delDate || !delNote) return showToast('Vui lòng nhập ngày giao và số phiếu xuất kho!', 'error');

        order.status = 'DELIVERED';
        order.progress = 65;
        order.deliveryDate = delDate;
        order.deliveryNote = delNote;

        pushActivity('DELIVERY', order.id, comp.id, `Giao hàng trước • Phiếu ${delNote}`, `${comp.shortName} đã nhận hàng (${formatVND(grandTotal)}) - Chờ xuất HĐ VAT`);
        showToast(`Đã xác nhận giao trước đơn ${order.id}!`, 'success');
    } else if (actionType === 'INVOICE') {
        const invNum = document.getElementById('wf-invoice-number').value.trim();
        const invDate = document.getElementById('wf-invoice-date').value;
        if (!invNum || !invDate) return showToast('Vui lòng nhập số hóa đơn VAT!', 'error');

        order.status = 'INVOICED';
        order.progress = 85;
        order.invoiceNumber = invNum;
        order.invoiceDate = invDate;

        pushActivity('INVOICE', order.id, comp.id, `Xuất hóa đơn VAT #${invNum}`, `${comp.shortName} • Chốt công nợ ${formatVND(grandTotal)} sau giao hàng`);
        showToast(`Đã xuất hóa đơn VAT #${invNum}!`, 'success');
    } else if (actionType === 'PAYMENT') {
        const amount = Number(document.getElementById('wf-pay-amount').value);
        const method = document.getElementById('wf-pay-method').value.trim();
        if (amount <= 0 || amount > remaining) return showToast('Số tiền thu không hợp lệ!', 'error');

        order.paidAmount = (Number(order.paidAmount) || 0) + amount;
        if (order.paidAmount >= grandTotal) {
            order.status = 'PAID';
            order.progress = 100;
        }

        pushActivity('PAYMENT', order.id, comp.id, `Thu công nợ ${formatVND(amount)}`, `${comp.shortName} thanh toán (${method}) cho HĐ #${order.invoiceNumber || order.id}`, true);
        showToast(`Đã ghi nhận thu ${formatVND(amount)}!`, 'success');
    }

    saveState();
    closeModal('workflow-modal');
    refreshAll();
}

function pushActivity(type, orderId, companyId, title, desc, completed = false) {
    const newAct = {
        id: uniqueId('ACT-', () => Date.now().toString(36) + Math.random().toString(36).slice(2, 5), activities),
        type,
        orderId,
        companyId,
        title,
        desc,
        time: nowLabel(),
        completed,
        _ts: nextTs()
    };
    activities.unshift(newAct);
    activeActivityHighlightId = newAct.id;
}

// Quick Payment from Bottom-Right Monospace Card
function openQuickPaymentModal() {
    const payableOrder = getFilteredOrders().find(o => o.status === 'INVOICED') || getFilteredOrders().find(o => o.status === 'DELIVERED');
    if (!payableOrder) {
        return showToast('Hiện không có đơn hàng nào đang chờ xuất hóa đơn hoặc chờ thu nợ!', 'success');
    }
    if (payableOrder.status === 'DELIVERED') {
        openWorkflowModal(payableOrder.id, 'INVOICE');
    } else {
        openWorkflowModal(payableOrder.id, 'PAYMENT');
    }
}

function sendDebtReminderToast() {
    showToast('Đã tổng hợp & gửi thông báo nhắc xuất hóa đơn / đối chiếu công nợ tới kế toán!', 'success');
}

// Order Modal Functions
function openOrderModal(orderId = null) {
    populateSelects();
    const tbody = document.getElementById('order-items-tbody');
    tbody.innerHTML = '';

    if (orderId) {
        const o = orders.find(x => x.id === orderId);
        document.getElementById('order-modal-title').textContent = `Chỉnh sửa Đơn hàng (${o.id})`;
        document.getElementById('edit-order-id').value = o.id;
        document.getElementById('order-company-id').value = o.companyId;
        document.getElementById('order-date').value = o.date;
        document.getElementById('order-due-date').value = o.dueDate || '';
        document.getElementById('order-note').value = o.note || '';
        document.getElementById('order-status').value = o.status || 'QUOTATION';
        document.getElementById('order-invoice-number').value = o.invoiceNumber || '';
        document.getElementById('order-invoice-date').value = o.invoiceDate || '';
        o.items.forEach(it => addOrderItemRow(it));
    } else {
        document.getElementById('order-modal-title').textContent = 'Tạo Báo giá / Đơn hàng Mới';
        document.getElementById('edit-order-id').value = '';
        if (globalCompanyFilter !== 'ALL') document.getElementById('order-company-id').value = globalCompanyFilter;
        document.getElementById('order-date').value = getTodayISO();
        document.getElementById('order-due-date').value = '';
        document.getElementById('order-note').value = '';
        document.getElementById('order-status').value = 'QUOTATION';
        document.getElementById('order-invoice-number').value = '';
        document.getElementById('order-invoice-date').value = '';
        addOrderItemRow();
    }
    onOrderStatusChange();

    recalcOrderModal();
    document.getElementById('order-modal').classList.remove('hidden');
}

function addOrderItemRow(item = { name: '', unit: 'Cái', qty: 1, price: 0, vat: 8 }) {
    const tbody = document.getElementById('order-items-tbody');
    const tr = document.createElement('tr');
    tr.className = 'item-row';
    tr.innerHTML = `
        <td class="p-2"><input type="text" class="item-name w-full px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs" placeholder="Tên sản phẩm / vật tư..." value="${item.name}"></td>
        <td class="p-2"><input type="text" class="item-unit w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-center" value="${item.unit}"></td>
        <td class="p-2"><input type="number" min="1" oninput="recalcOrderModal()" class="item-qty w-full px-2 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-right font-semibold" value="${item.qty}"></td>
        <td class="p-2"><input type="number" min="0" step="1000" oninput="recalcOrderModal()" class="item-price w-full px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-right font-semibold" value="${item.price}"></td>
        <td class="p-2">
            <select onchange="recalcOrderModal()" class="item-vat w-full px-1.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-right font-semibold">
                <option value="0" ${item.vat == 0 ? 'selected' : ''}>0%</option>
                <option value="5" ${item.vat == 5 ? 'selected' : ''}>5%</option>
                <option value="8" ${item.vat == 8 ? 'selected' : ''}>8%</option>
                <option value="10" ${item.vat == 10 ? 'selected' : ''}>10%</option>
            </select>
        </td>
        <td class="p-2 text-right font-bold text-slate-800 item-line-total">0 ₫</td>
        <td class="p-2 text-center"><button type="button" onclick="this.closest('tr').remove(); recalcOrderModal();" class="text-slate-400 hover:text-rose-500"><i data-lucide="x" class="w-4 h-4"></i></button></td>
    `;
    tbody.appendChild(tr);
    renderIcons();
    recalcOrderModal();
}

function recalcOrderModal() {
    let sub = 0, vat = 0;
    document.querySelectorAll('#order-items-tbody .item-row').forEach(r => {
        const q = Number(r.querySelector('.item-qty').value) || 0;
        const p = Number(r.querySelector('.item-price').value) || 0;
        const v = Number(r.querySelector('.item-vat').value) || 0;
        const line = q * p;
        const lineVat = line * (v / 100);
        r.querySelector('.item-line-total').textContent = formatVND(line + lineVat);
        sub += line;
        vat += lineVat;
    });
    document.getElementById('modal-subtotal').textContent = formatVND(sub);
    document.getElementById('modal-vat').textContent = formatVND(vat);
    document.getElementById('modal-grandtotal').textContent = formatVND(Math.round(sub + vat));
}

function saveOrder() {
    const editId = document.getElementById('edit-order-id').value;
    const companyId = document.getElementById('order-company-id').value;
    const date = document.getElementById('order-date').value;
    const dueDate = document.getElementById('order-due-date').value;
    const note = document.getElementById('order-note').value.trim();
    const status = document.getElementById('order-status').value || 'QUOTATION';
    const invoiceNumber = document.getElementById('order-invoice-number').value.trim();
    const invoiceDate = document.getElementById('order-invoice-date').value;
    if (!companyId) return showToast('Vui lòng chọn công ty khách hàng!', 'error');
    if (!date) return showToast('Vui lòng chọn ngày lập báo giá!', 'error');

    const items = [];
    document.querySelectorAll('#order-items-tbody .item-row').forEach(r => {
        const name = r.querySelector('.item-name').value.trim();
        const unit = r.querySelector('.item-unit').value.trim() || 'Cái';
        const qty = Number(r.querySelector('.item-qty').value) || 0;
        const price = Number(r.querySelector('.item-price').value) || 0;
        const vat = Number(r.querySelector('.item-vat').value) || 0;
        if (name && qty > 0) items.push({ name, unit, qty, price, vat });
    });

    if (items.length === 0) return showToast('Vui lòng nhập ít nhất 1 sản phẩm hợp lệ!', 'error');

    const comp = getCompany(companyId);
    if (editId) {
        const existing = orders.find(o => o.id === editId);
        if (existing) {
            Object.assign(existing, { companyId, date, dueDate, note, items, title: items[0].name });
            applyOrderStatus(existing, status, { invoiceNumber, invoiceDate });
        }
        showToast(`Đã cập nhật đơn ${editId}`, 'success');
    } else {
        const newId = orderIdForDate(date);
        const newOrder = {
            id: newId,
            companyId,
            title: items[0].name,
            date,
            dueDate,
            status: 'QUOTATION',
            progress: 30,
            deliveryDate: '',
            deliveryNote: '',
            invoiceNumber: '',
            invoiceDate: '',
            paidAmount: 0,
            note,
            items,
            _ts: Date.now()
        };
        applyOrderStatus(newOrder, status, { invoiceNumber, invoiceDate });
        orders.unshift(newOrder);
        const { grandTotal } = calcOrderTotals(newOrder);
        pushActivity('QUOTE', newId, companyId, `Tạo Báo giá mới #${newId}`, `${comp.shortName} • Tổng giá trị ${formatVND(grandTotal)}`, status !== 'QUOTATION');
        if (status !== 'QUOTATION') pushActivity('DELIVERY', newId, companyId, `Giao hàng • Phiếu ${newOrder.deliveryNote}`, `${comp.shortName} đã nhận hàng (${formatVND(grandTotal)})`, status !== 'DELIVERED');
        if (status === 'INVOICED' || status === 'PAID') pushActivity('INVOICE', newId, companyId, `Xuất hóa đơn VAT #${newOrder.invoiceNumber}`, `${comp.shortName} • Chốt công nợ ${formatVND(grandTotal)}`, status === 'PAID');
        if (status === 'PAID') pushActivity('PAYMENT', newId, companyId, `Thu công nợ ${formatVND(grandTotal)}`, `${comp.shortName} đã tất toán HĐ #${newOrder.invoiceNumber}`, true);
        showToast(`Đã tạo đơn ${newId} – ${ORDER_STATUS_LABEL[status]}!`, 'success');
    }

    saveState();
    closeModal('order-modal');
    refreshAll();
}

const ORDER_STATUS_LABEL = { QUOTATION: '1. Báo giá', DELIVERED: '2. Giao trước - xuất HĐ sau', INVOICED: '3. Đã xuất HĐ', PAID: '4. Đã tất toán' };

/** Mã đơn = ngày lập báo giá dạng ddmmyy (vd 12/12/2026 → 121226); trùng ngày thì thêm -2, -3… */
function orderIdForDate(iso) {
    const [y, m, d] = (iso || getTodayISO()).split('-');
    const base = `${d}${m}${y.slice(2)}`;
    if (!orders.some(o => o.id === base)) return base;
    let n = 2;
    while (orders.some(o => o.id === `${base}-${n}`)) n++;
    return `${base}-${n}`;
}

/** Đặt trạng thái chọn trong form và điền các thông tin đi kèm để tổng hợp sang Hóa đơn & Công nợ */
function applyOrderStatus(o, status, { invoiceNumber = '', invoiceDate = '' } = {}) {
    const rank = { QUOTATION: 0, DELIVERED: 1, INVOICED: 2, PAID: 3 }[status] ?? 0;
    const { grandTotal } = calcOrderTotals(o);
    o.status = status;
    o.progress = [30, 65, 85, 100][rank];
    if (rank >= 1) {
        o.deliveryDate = o.deliveryDate || o.date;
        o.deliveryNote = o.deliveryNote || `PXK-${o.id}`;
    } else { o.deliveryDate = ''; o.deliveryNote = ''; }
    if (rank >= 2) {
        o.invoiceNumber = invoiceNumber || o.invoiceNumber || o.id;
        o.invoiceDate = invoiceDate || o.invoiceDate || o.date;
    } else { o.invoiceNumber = ''; o.invoiceDate = ''; }
    if (rank === 3) o.paidAmount = grandTotal;
    else if (rank < 2 || (Number(o.paidAmount) || 0) >= grandTotal) o.paidAmount = 0;
}

function onOrderStatusChange() {
    const s = document.getElementById('order-status').value;
    document.getElementById('order-invoice-row').classList.toggle('hidden', !(s === 'INVOICED' || s === 'PAID'));
}

function deleteOrder(orderId) {
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const comp = getCompany(o.companyId);
    showConfirm(`Xóa đơn ${o.id}?`, `Đơn "${o.title}" của ${comp ? comp.name : 'khách hàng'} và các nhật ký liên quan sẽ bị xóa. Không thể hoàn tác.`, () => {
        orders = orders.filter(x => x.id !== orderId);
        activities = activities.filter(a => a.orderId !== orderId);
        pushActivity('QUOTE', '', o.companyId, `Đã xóa đơn #${o.id}`, `${comp ? comp.shortName : ''} • ${o.title}`, true);
        saveState();
        refreshAll();
        showToast(`Đã xóa đơn ${o.id}`, 'success');
    });
}

// Company Modal Functions
function openCompanyModal(companyId = null) {
    if (companyId) {
        const c = getCompany(companyId);
        document.getElementById('company-modal-title').textContent = 'Cập nhật Công ty Khách hàng';
        document.getElementById('edit-company-id').value = c.id;
        document.getElementById('comp-name').value = c.name;
        document.getElementById('comp-tax').value = c.taxCode;
        document.getElementById('comp-limit').value = c.creditLimit;
        document.getElementById('comp-contact').value = c.contact || '';
        document.getElementById('comp-phone').value = c.phone || '';
        document.getElementById('comp-address').value = c.address || '';
    } else {
        document.getElementById('company-modal-title').textContent = 'Thêm Công ty Khách hàng Mới';
        document.getElementById('edit-company-id').value = '';
        document.getElementById('comp-name').value = '';
        document.getElementById('comp-tax').value = '';
        document.getElementById('comp-limit').value = 150000000;
        document.getElementById('comp-contact').value = '';
        document.getElementById('comp-phone').value = '';
        document.getElementById('comp-address').value = '';
    }
    document.getElementById('company-modal').classList.remove('hidden');
}

function saveCompany() {
    const editId = document.getElementById('edit-company-id').value;
    const name = document.getElementById('comp-name').value.trim();
    const taxCode = document.getElementById('comp-tax').value.trim();
    const creditLimit = Number(document.getElementById('comp-limit').value) || 0;
    const contact = document.getElementById('comp-contact').value.trim();
    const phone = document.getElementById('comp-phone').value.trim();
    const address = document.getElementById('comp-address').value.trim();

    if (!name || !taxCode) return showToast('Vui lòng nhập Tên công ty và Mã số thuế!', 'error');

    const words = name.replace(/Công ty|TNHH|CP|Cổ Phần|Thương mại|Xây dựng/gi, '').trim().split(' ');
    const shortName = words.slice(-2).join(' ') || name.substring(0, 10);
    const palette = ['#0077FF', '#10B981', '#F59E0B', '#6366F1', '#EC4899'];

    if (editId) {
        const c = companies.find(x => x.id === editId);
        if (c) Object.assign(c, { name, shortName, taxCode, creditLimit, contact, phone, address });
        showToast('Đã cập nhật thông tin công ty!', 'success');
    } else {
        companies.push({
            id: uniqueId('COMP-', () => Date.now().toString(36).toUpperCase(), companies),
            _ts: Date.now(),
            shortName,
            color: palette[companies.length % palette.length],
            name,
            taxCode,
            creditLimit,
            contact,
            phone,
            address
        });
        showToast('Đã thêm công ty khách hàng mới!', 'success');
    }

    saveState();
    closeModal('company-modal');
    refreshAll();
}

function deleteCompany(id) {
    if (orders.some(o => o.companyId === id)) {
        return showToast('Không thể xóa công ty đang có đơn hàng/công nợ!', 'error');
    }
    showConfirm('Xóa công ty này?', 'Bạn chắc chắn muốn xóa khách hàng này khỏi danh sách?', () => {
        companies = companies.filter(c => c.id !== id);
        saveState();
        refreshAll();
        showToast('Đã xóa công ty!', 'success');
    });
}

// Manual Activity Note Modal
function openActivityNoteModal() {
    populateSelects();
    document.getElementById('act-note-title').value = '';
    document.getElementById('act-note-desc').value = '';
    document.getElementById('activity-note-modal').classList.remove('hidden');
}

function saveManualActivity() {
    const type = document.getElementById('act-note-type').value;
    const companyId = document.getElementById('act-note-company').value;
    const title = document.getElementById('act-note-title').value.trim();
    const desc = document.getElementById('act-note-desc').value.trim();

    if (!title) return showToast('Vui lòng nhập tiêu đề nhật ký!', 'error');

    const comp = getCompany(companyId);
    pushActivity(type, '', companyId, title, `${comp.shortName} • ${desc || 'Ghi nhận thủ công'}`);
    saveState();
    closeModal('activity-note-modal');
    refreshAll();
    showToast('Đã lưu vào Nhật ký giao nhận!', 'success');
}

// Print Document Preview
function openPrintPreview(orderId) {
    currentPrintOrderId = orderId;
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    const sel = document.getElementById('print-doc-type');
    if (o.status === 'QUOTATION') sel.value = 'QUOTATION';
    else if (o.status === 'DELIVERED') sel.value = 'DELIVERY';
    else sel.value = 'PAYMENT_REQ';

    renderPrintDocument();
    document.getElementById('print-modal').classList.remove('hidden');
}

function renderPrintDocument() {
    const o = orders.find(x => x.id === currentPrintOrderId);
    if (!o) return;
    const comp = getCompany(o.companyId);
    const docType = document.getElementById('print-doc-type').value;
    const { subtotal, vatTotal, grandTotal, paid, remaining } = calcOrderTotals(o);

    const titles = {
        QUOTATION: ['BẢNG BÁO GIÁ KIÊM XÁC NHẬN ĐẶT HÀNG', `Số: ${o.id}/BG • Ngày lập: ${formatDateVN(o.date)}`],
        DELIVERY: ['BIÊN BẢN GIAO NHẬN HÀNG HÓA', `Phiếu xuất: ${o.deliveryNote || o.id + '/PXK'} • Ngày giao: ${formatDateVN(o.deliveryDate || getTodayISO())}`],
        PAYMENT_REQ: ['GIẤY ĐỀ NGHỊ THANH TOÁN & ĐỐI CHIẾU CÔNG NỢ', `Căn cứ ĐH: ${o.id} • Số HĐ VAT: ${o.invoiceNumber || 'Chưa xuất HĐ'}`]
    };

    const rows = o.items.map((it, i) => `
        <tr class="border-b border-slate-300">
            <td class="py-2 px-2 text-center border-r border-slate-300">${i + 1}</td>
            <td class="py-2 px-3 border-r border-slate-300">${it.name}</td>
            <td class="py-2 px-2 text-center border-r border-slate-300">${it.unit}</td>
            <td class="py-2 px-2 text-right border-r border-slate-300">${it.qty}</td>
            <td class="py-2 px-3 text-right border-r border-slate-300">${formatVND(it.price)}</td>
            <td class="py-2 px-2 text-center border-r border-slate-300">${it.vat}%</td>
            <td class="py-2 px-3 text-right font-semibold">${formatVND(it.qty * it.price)}</td>
        </tr>
    `).join('');

    document.getElementById('print-area').innerHTML = `
        <div class="border-b-2 border-slate-800 pb-4 mb-5 flex justify-between items-start">
            <div>
                <h2 class="font-bold text-base uppercase text-slate-900">CÔNG TY TNHH THƯƠNG MẠI & DỊCH VỤ B2B FLOW</h2>
                <p class="text-xs text-slate-600">MST: 0319998888 • Hotline: 1900 6868</p>
                <p class="text-xs text-slate-600">Địa chỉ: Tòa nhà Landmark, Quận Bình Thạnh, TP. Hồ Chí Minh</p>
            </div>
            <div class="text-right text-xs text-slate-500">
                <p>Chứng từ B2B</p>
                <p>Ngày in: ${formatDateVN(getTodayISO())}</p>
            </div>
        </div>
        <div class="text-center mb-5">
            <h1 class="text-lg font-bold uppercase text-slate-900">${titles[docType][0]}</h1>
            <p class="text-xs text-slate-500 italic mt-0.5">${titles[docType][1]}</p>
        </div>
        <div class="bg-slate-50 p-4 rounded-xl border border-slate-200 mb-5 text-xs space-y-1">
            <p><span class="font-semibold w-28 inline-block">Khách hàng:</span> <span class="font-bold uppercase">${comp.name}</span></p>
            <p><span class="font-semibold w-28 inline-block">Mã số thuế:</span> ${comp.taxCode}</p>
            <p><span class="font-semibold w-28 inline-block">Địa chỉ:</span> ${comp.address || '—'}</p>
            <p><span class="font-semibold w-28 inline-block">Liên hệ:</span> ${comp.contact || '—'} (${comp.phone || '—'})</p>
        </div>
        <table class="w-full border border-slate-300 text-xs mb-5">
            <thead>
                <tr class="bg-slate-100 border-b border-slate-300 font-bold">
                    <th class="py-2 px-2 text-center border-r border-slate-300 w-10">STT</th>
                    <th class="py-2 px-3 text-left border-r border-slate-300">Tên hàng hóa / Quy cách</th>
                    <th class="py-2 px-2 text-center border-r border-slate-300 w-14">ĐVT</th>
                    <th class="py-2 px-2 text-right border-r border-slate-300 w-14">SL</th>
                    <th class="py-2 px-3 text-right border-r border-slate-300 w-28">Đơn giá</th>
                    <th class="py-2 px-2 text-center border-r border-slate-300 w-14">VAT</th>
                    <th class="py-2 px-3 text-right w-32">Thành tiền</th>
                </tr>
            </thead>
            <tbody>${rows}</tbody>
        </table>
        <div class="flex justify-end mb-8">
            <div class="w-72 text-xs space-y-1.5">
                <div class="flex justify-between"><span>Cộng tiền hàng:</span><span class="font-bold">${formatVND(subtotal)}</span></div>
                <div class="flex justify-between"><span>Thuế GTGT (VAT):</span><span class="font-bold">${formatVND(vatTotal)}</span></div>
                <div class="flex justify-between text-sm font-bold border-t border-slate-400 pt-1.5"><span>Tổng thanh toán:</span><span>${formatVND(grandTotal)}</span></div>
                ${docType === 'PAYMENT_REQ' ? `
                    <div class="flex justify-between text-emerald-700"><span>Đã thanh toán:</span><span>${formatVND(paid)}</span></div>
                    <div class="flex justify-between text-sm font-bold text-rose-700 border-t border-slate-300 pt-1"><span>Còn phải thu:</span><span>${formatVND(remaining)}</span></div>
                ` : ''}
            </div>
        </div>
        <div class="grid grid-cols-2 gap-8 text-center text-xs pt-2">
            <div><p class="font-bold uppercase">ĐẠI DIỆN BÊN MUA</p><p class="text-slate-400 italic">(Ký, ghi rõ họ tên & đóng dấu)</p><div class="h-16"></div></div>
            <div><p class="font-bold uppercase">ĐẠI DIỆN BÊN BÁN</p><p class="text-slate-400 italic">(Ký, ghi rõ họ tên & đóng dấu)</p><div class="h-16"></div></div>
        </div>
    `;
}

// --- 11. EXPORT CSV, SELECTS & UTILITIES ---
function populateSelects() {
    const globalSel = document.getElementById('global-company-filter');
    const cur = globalSel.value;
    globalSel.innerHTML = `<option value="ALL">Tất cả Công ty KH (${companies.length})</option>` +
        companies.map(c => `<option value="${c.id}">${c.name}</option>`).join('');
    if (companies.some(c => c.id === cur)) globalSel.value = cur;

    const opts = companies.map(c => `<option value="${c.id}">${c.name} (MST: ${c.taxCode})</option>`).join('');
    for (const id of ['order-company-id', 'act-note-company']) {
        const sel = document.getElementById(id);
        const keep = sel.value;
        sel.innerHTML = opts;
        if (keep && companies.some(c => c.id === keep)) sel.value = keep;
    }
}

function exportCSV() {
    const headers = ['Ma_DH', 'Ngay_Tao', 'Cong_Ty', 'MST', 'Trang_Thai', 'Phieu_Giao', 'So_HD_VAT', 'Tong_Tien_VAT', 'Da_Thu', 'Con_No'];
    const rows = orders.map(o => {
        const comp = getCompany(o.companyId);
        const { grandTotal, paid, remaining } = calcOrderTotals(o);
        return [o.id, o.date, `"${comp.name}"`, `"${comp.taxCode}"`, o.status, o.deliveryNote || '', o.invoiceNumber || '', grandTotal, paid, remaining].join(',');
    });
    const blob = new Blob(['\uFEFF' + [headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Bao_Cao_B2B_Cong_No_${getTodayISO()}.csv`;
    link.click();
    showToast('Đã xuất file báo cáo CSV!', 'success');
}

function closeModal(id) {
    document.getElementById(id).classList.add('hidden');
}

function showToast(msg, type = 'success') {
    const container = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = `${type === 'error' ? 'bg-rose-600' : 'bg-slate-900'} text-white px-4 py-3 rounded-full shadow-xl text-xs font-semibold flex items-center gap-2 pointer-events-auto transition-all`;
    el.innerHTML = `<i data-lucide="${type === 'error' ? 'alert-circle' : 'check-circle-2'}" class="w-4 h-4"></i><span>${msg}</span>`;
    container.appendChild(el);
    renderIcons();
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 3000);
}

function showConfirm(title, msg, onYes) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-msg').textContent = msg;
    document.getElementById('confirm-yes-btn').onclick = () => { closeModal('confirm-modal'); onYes(); };
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function refreshAll() {
    document.getElementById('nav-badge-companies').textContent = companies.length;
    document.getElementById('nav-badge-orders').textContent = getFilteredOrders().length;
    populateSelects();
    renderDashboard();
    renderCompaniesView();
    renderOrdersView();
    renderInvoicesView();
    renderFullActivityView();
    renderIcons();
}

/* ---------- cầu nối cho data.js ---------- */
export const S = {
    get companies() { return companies; }, set companies(v) { companies = v; },
    get orders() { return orders; }, set orders(v) { orders = v; },
    get activities() { return activities; }, set activities(v) { activities = v; },
};
export function setHighlightDefault() {
    if (!activities.some(a => a.id === activeActivityHighlightId)) activeActivityHighlightId = activities[1]?.id || activities[0]?.id || null;
}
export { refreshAll, showToast, showConfirm, closeModal, getCompany };

// Hàm được gọi từ onclick="" trong HTML
Object.assign(window, { addOrderItemRow, deleteOrder, onOrderStatusChange, calcOrderTotals, closeModal, deleteCompany, exportCSV, filterOrdersQuick, formatCompactVND, formatDateVN, formatVND, getCompany, getFilteredActivities, getFilteredOrders, getTodayISO, onGlobalCompanyFilterChange, openActivityNoteModal, openCompanyModal, openOrderModal, openPrintPreview, openQuickPaymentModal, openWorkflowModal, populateSelects, pushActivity, recalcOrderModal, refreshAll, renderCompaniesView, renderDashboard, renderDashboardActivityLog, renderFullActivityView, renderInvoicesView, renderOrdersView, renderPrintDocument, renderSparklineInsights, renderTimelinePills, saveCompany, saveManualActivity, saveOrder, selectActivityItem, selectCompanyFilter, sendDebtReminderToast, setActivityFilter, setOrderStatusFilter, showConfirm, showToast, submitWorkflowTransition, switchTab, toggleActivityComplete });
