(function () {
    const MESES_LONGO = [
        'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
        'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ];
    const MESES_CURTO = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

    function pad(n) {
        return String(n).padStart(2, '0');
    }

    function toISO(date) {
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    function parseISO(str) {
        if (!str || typeof str !== 'string') return null;
        const m = str.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return null;
        const y = Number(m[1]), mo = Number(m[2]) - 1, d = Number(m[3]);
        const dt = new Date(y, mo, d, 12, 0, 0, 0);
        if (dt.getFullYear() !== y || dt.getMonth() !== mo || dt.getDate() !== d) return null;
        return dt;
    }

    function parseFlexibleDate(val) {
        if (val === null || val === undefined || val === '') return null;
        if (val instanceof Date && !isNaN(val.getTime())) {
            return toISO(new Date(val.getFullYear(), val.getMonth(), val.getDate(), 12, 0, 0, 0));
        }
        if (typeof val === 'number' && isFinite(val) && val > 20000 && val < 80000) {
            // Número serial de data do Excel (base 1899-12-30)
            const utcDays = Math.floor(val - 25569);
            const dt = new Date(utcDays * 86400 * 1000);
            return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
        }
        const s = String(val).trim();
        if (!s) return null;

        // YYYY-MM-DD ou YYYY/MM/DD
        let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
        if (m) {
            const iso = `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
            return parseISO(iso) ? iso : null;
        }

        // DD/MM/YYYY ou DD-MM-YYYY
        m = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
        if (m) {
            const iso = `${m[3]}-${pad(m[2])}-${pad(m[1])}`;
            return parseISO(iso) ? iso : null;
        }

        // ISO com timestamp
        m = s.match(/^(\d{4}-\d{2}-\d{2})T/);
        if (m && parseISO(m[1])) return m[1];

        return null;
    }

    function todayISO() {
        return toISO(new Date());
    }

    function addDays(isoStr, days) {
        const dt = parseISO(isoStr);
        if (!dt) return isoStr;
        dt.setDate(dt.getDate() + days);
        return toISO(dt);
    }

    function diffDays(isoA, isoB) {
        const a = parseISO(isoA);
        const b = parseISO(isoB);
        if (!a || !b) return 0;
        return Math.round((a.getTime() - b.getTime()) / 86400000);
    }

    function formatBR(isoStr, shortYear = false) {
        const dt = parseISO(isoStr);
        if (!dt) return '-';
        const y = shortYear ? String(dt.getFullYear()).slice(-2) : dt.getFullYear();
        return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${y}`;
    }

    function formatNowBR() {
        const now = new Date();
        return `${pad(now.getDate())}/${pad(now.getMonth() + 1)}/${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    }

    function formatFileStamp() {
        const now = new Date();
        return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`;
    }

    function getCW(dateObj) {
        const d = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());
        const start = new Date(d.getFullYear(), 0, 1);
        const diff = d.getTime() - start.getTime() + (start.getTimezoneOffset() - d.getTimezoneOffset()) * 60000;
        const dayOfYear = Math.floor(diff / 86400000) + 1;
        return Math.ceil((dayOfYear + start.getDay()) / 7);
    }

    function daysInMonth(year, monthIdx) {
        return new Date(year, monthIdx + 1, 0).getDate();
    }

    function minISO(a, b) {
        return a <= b ? a : b;
    }

    function maxISO(a, b) {
        return a >= b ? a : b;
    }

    window.Dates = {
        MESES_LONGO,
        MESES_CURTO,
        pad,
        toISO,
        parseISO,
        parseFlexibleDate,
        todayISO,
        addDays,
        diffDays,
        formatBR,
        formatNowBR,
        formatFileStamp,
        getCW,
        daysInMonth,
        minISO,
        maxISO
    };
})();
