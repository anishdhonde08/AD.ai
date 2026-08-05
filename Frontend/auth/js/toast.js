// Toast Notification Utility System (Top-Right, 4-Second Auto Dismiss)

(function () {
    let toastContainer = null;

    function getToastContainer() {
        if (!toastContainer) {
            toastContainer = document.getElementById('toastContainer');
            if (!toastContainer) {
                toastContainer = document.createElement('div');
                toastContainer.id = 'toastContainer';
                toastContainer.className = 'toast-container-top-right';
                document.body.appendChild(toastContainer);
            }
        }
        return toastContainer;
    }

    window.showToast = function (message, type = 'info', duration = 4000) {
        const container = getToastContainer();
        const toast = document.createElement('div');
        toast.className = `toast-item toast-${type}`;

        let iconClass = 'fa-circle-info';
        if (type === 'success') iconClass = 'fa-circle-check';
        if (type === 'error') iconClass = 'fa-circle-exclamation';

        toast.innerHTML = `
            <div class="toast-content">
                <i class="fa-solid ${iconClass} toast-icon"></i>
                <span class="toast-message">${escapeHtml(message)}</span>
            </div>
            <button type="button" class="toast-close-btn" aria-label="Close notification">&times;</button>
        `;

        const closeBtn = toast.querySelector('.toast-close-btn');
        closeBtn.addEventListener('click', () => removeToast(toast));

        container.appendChild(toast);

        // Auto dismiss timer
        setTimeout(() => {
            removeToast(toast);
        }, duration);
    };

    function removeToast(toast) {
        if (!toast || toast.classList.contains('toast-hiding')) return;
        toast.classList.add('toast-hiding');
        setTimeout(() => {
            if (toast && toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        }, 300);
    }

    function escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }
})();
