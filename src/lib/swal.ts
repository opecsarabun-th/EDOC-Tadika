import Swal from 'sweetalert2';

const baseModal = Swal.mixin({
  buttonsStyling: false,
  reverseButtons: true,
  focusCancel: false,
  showClass: {
    popup: 'etadika-swal-show',
    backdrop: 'etadika-swal-backdrop-show',
  },
  hideClass: {
    popup: 'etadika-swal-hide',
    backdrop: 'etadika-swal-backdrop-hide',
  },
  customClass: {
    container: 'etadika-swal-container',
    popup: 'etadika-swal-popup',
    title: 'etadika-swal-title',
    htmlContainer: 'etadika-swal-text',
    icon: 'etadika-swal-icon',
    actions: 'etadika-swal-actions',
    confirmButton: 'etadika-swal-btn etadika-swal-btn-primary',
    cancelButton: 'etadika-swal-btn etadika-swal-btn-cancel',
    denyButton: 'etadika-swal-btn etadika-swal-btn-cancel',
    footer: 'etadika-swal-footer',
  },
});

const toastMixin = Swal.mixin({
  toast: true,
  position: 'top-end',
  showConfirmButton: false,
  showCloseButton: true,
  timer: 3400,
  timerProgressBar: true,
  buttonsStyling: false,
  customClass: {
    popup: 'etadika-swal-toast',
    title: 'etadika-swal-toast-title',
    htmlContainer: 'etadika-swal-toast-text',
    timerProgressBar: 'etadika-swal-timer-bar',
    closeButton: 'etadika-swal-toast-close',
  },
  didOpen: (toastEl) => {
    toastEl.addEventListener('mouseenter', Swal.stopTimer);
    toastEl.addEventListener('mouseleave', Swal.resumeTimer);
  },
});

export const showAlert = {
  toastSuccess(title: string, text?: string) {
    return toastMixin.fire({
      icon: 'success',
      title,
      ...(text ? { text } : {}),
    });
  },

  toastError(title: string, text?: string) {
    return toastMixin.fire({
      icon: 'error',
      title,
      ...(text ? { text } : {}),
      timer: 4500,
    });
  },

  toastWarning(title: string, text?: string) {
    return toastMixin.fire({
      icon: 'warning',
      title,
      ...(text ? { text } : {}),
    });
  },

  toastInfo(title: string, text?: string) {
    return toastMixin.fire({
      icon: 'info',
      title,
      ...(text ? { text } : {}),
    });
  },

  success(title: string, text?: string) {
    return baseModal.fire({
      icon: 'success',
      title,
      ...(text ? { text } : {}),
      confirmButtonText: 'ตกลง',
      timer: 2600,
      timerProgressBar: true,
    });
  },

  error(title: string, text?: string) {
    return baseModal.fire({
      icon: 'error',
      title,
      ...(text ? { text } : {}),
      confirmButtonText: 'รับทราบ',
      customClass: {
        container: 'etadika-swal-container',
        popup: 'etadika-swal-popup',
        title: 'etadika-swal-title',
        htmlContainer: 'etadika-swal-text',
        icon: 'etadika-swal-icon',
        actions: 'etadika-swal-actions',
        confirmButton: 'etadika-swal-btn etadika-swal-btn-danger',
      },
    });
  },

  warning(title: string, text?: string) {
    return baseModal.fire({
      icon: 'warning',
      title,
      ...(text ? { text } : {}),
      confirmButtonText: 'รับทราบ',
    });
  },

  async confirm(options: {
    title: string;
    text: string;
    confirmText?: string;
    cancelText?: string;
    variant?: 'primary' | 'danger' | 'warning';
  }): Promise<boolean> {
    const variant = options.variant || 'primary';
    const confirmClass =
      variant === 'danger'
        ? 'etadika-swal-btn etadika-swal-btn-danger'
        : variant === 'warning'
          ? 'etadika-swal-btn etadika-swal-btn-amber'
          : 'etadika-swal-btn etadika-swal-btn-primary';

    const result = await baseModal.fire({
      icon: variant === 'danger' || variant === 'warning' ? 'warning' : 'question',
      title: options.title,
      text: options.text,
      showCancelButton: true,
      confirmButtonText: options.confirmText || 'ยืนยัน',
      cancelButtonText: options.cancelText || 'ยกเลิก',
      focusCancel: variant === 'danger',
      customClass: {
        container: 'etadika-swal-container',
        popup: 'etadika-swal-popup',
        title: 'etadika-swal-title',
        htmlContainer: 'etadika-swal-text',
        icon: 'etadika-swal-icon',
        actions: 'etadika-swal-actions',
        confirmButton: confirmClass,
        cancelButton: 'etadika-swal-btn etadika-swal-btn-cancel',
      },
    });
    return result.isConfirmed;
  },

  async confirmDelete(title: string, message: string): Promise<boolean> {
    return this.confirm({
      title,
      text: message,
      confirmText: 'ยืนยันการลบ',
      cancelText: 'ยกเลิก',
      variant: 'danger',
    });
  },

  async confirmLogout(): Promise<boolean> {
    return this.confirm({
      title: 'ออกจากระบบ E-TADIKA',
      text: 'คุณต้องการออกจากระบบสารสนเทศศูนย์ตาดีกาในขณะนี้ใช่หรือไม่?',
      confirmText: 'ออกจากระบบ',
      cancelText: 'อยู่ต่อ',
      variant: 'danger',
    });
  },
};
