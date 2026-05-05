import React, { useEffect, useState } from 'react';
import { FiX, FiAlertCircle, FiInfo, FiAlertTriangle, FiCheckCircle } from 'react-icons/fi';

const Modal = ({ 
  isOpen, 
  onClose, 
  title, 
  children, 
  size = 'md',
  showCloseButton = true,
  closeOnOverlayClick = true,
  className = ''
}) => {
  // ปิด modal เมื่อกดปุ่ม Escape
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener('keydown', handleEscape);
      // ป้องกันการ scroll ของ body
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // กำหนดขนาดของ modal - รองรับทุกขนาดหน้าจอ
  const sizeClasses = {
    sm: 'w-[95vw] max-w-[95vw] xs:w-full xs:max-w-sm sm:max-w-md',
    md: 'w-[95vw] max-w-[95vw] xs:w-full xs:max-w-md sm:max-w-lg md:max-w-xl',
    lg: 'w-[95vw] max-w-[95vw] xs:w-full xs:max-w-lg sm:max-w-xl md:max-w-2xl lg:max-w-3xl',
    xl: 'w-[95vw] max-w-[95vw] xs:w-full xs:max-w-xl sm:max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl',
    full: 'w-[95vw] max-w-[95vw] xs:w-[98vw] xs:max-w-[98vw]'
  };

  const handleOverlayClick = (e) => {
    if (closeOnOverlayClick && e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-60 backdrop-blur-sm flex items-center justify-center z-50 p-2 xs:p-3 sm:p-4 md:p-6 animate-fadeIn safe-area-top safe-area-bottom"
      onClick={handleOverlayClick}
      style={{ 
        WebkitBackdropFilter: 'blur(4px)',
        backdropFilter: 'blur(4px)'
      }}
    >
      <div 
        className={`
          bg-white rounded-lg xs:rounded-xl sm:rounded-2xl shadow-2xl ${sizeClasses[size]} 
          max-h-[90vh] portrait:max-h-[85vh] landscape:max-h-[90vh] 
          landscape-adjust flex flex-col ${className}
          transform transition-all duration-300 animate-scaleIn
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header - Responsive Padding & Text */}
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between p-3 xs:p-4 sm:p-5 md:p-6 border-b border-gray-200 flex-shrink-0">
            {title && (
              <h2 className="responsive-text-lg xs:text-base sm:text-lg md:text-xl lg:text-2xl font-semibold text-gray-900 truncate pr-2">
                {title}
              </h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className="text-gray-400 hover:text-gray-600 transition-all hover:rotate-90 transform duration-300 flex-shrink-0 mobile-touch-target p-1"
                aria-label="ปิด"
              >
                <FiX className="w-5 h-5 xs:w-5 xs:h-5 sm:w-6 sm:h-6" />
              </button>
            )}
          </div>
        )}

        {/* Content - Responsive Scrolling */}
        <div className="flex-1 overflow-y-auto mobile-scroll-y overscroll-contain">
          {children}
        </div>
      </div>
    </div>
  );
};

// Confirmation Modal Component
export const ConfirmModal = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title = 'ยืนยันการดำเนินการ',
  message = 'คุณแน่ใจที่จะดำเนินการนี้หรือไม่?',
  confirmText = 'ยืนยัน',
  cancelText = 'ยกเลิก',
  type = 'danger', // 'danger', 'warning', 'info', 'success'
  isLoading = false
}) => {
  const [isAnimating, setIsAnimating] = useState(false);

  const handleConfirm = () => {
    setIsAnimating(true);
    setTimeout(() => {
      onConfirm();
      setIsAnimating(false);
    }, 200);
  };

  const typeStyles = {
    danger: {
      gradient: 'from-red-500 to-pink-600',
      confirmButton: 'bg-gradient-to-r from-red-500 to-pink-600 hover:from-red-600 hover:to-pink-700 shadow-lg shadow-red-500/50',
      iconBg: 'bg-gradient-to-br from-red-100 to-pink-100',
      iconColor: 'text-red-600',
      ringColor: 'focus:ring-red-500',
      glowColor: 'shadow-red-500/20',
      icon: (
        <FiAlertCircle className="w-8 h-8" />
      )
    },
    warning: {
      gradient: 'from-amber-500 to-orange-600',
      confirmButton: 'bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 shadow-lg shadow-amber-500/50',
      iconBg: 'bg-gradient-to-br from-amber-100 to-orange-100',
      iconColor: 'text-amber-600',
      ringColor: 'focus:ring-amber-500',
      glowColor: 'shadow-amber-500/20',
      icon: (
        <FiAlertTriangle className="w-8 h-8" />
      )
    },
    info: {
      gradient: 'from-blue-500 to-cyan-600',
      confirmButton: 'bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 shadow-lg shadow-blue-500/50',
      iconBg: 'bg-gradient-to-br from-blue-100 to-cyan-100',
      iconColor: 'text-blue-600',
      ringColor: 'focus:ring-blue-500',
      glowColor: 'shadow-blue-500/20',
      icon: (
        <FiInfo className="w-8 h-8" />
      )
    },
    success: {
      gradient: 'from-emerald-500 to-teal-600',
      confirmButton: 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 shadow-lg shadow-emerald-500/50',
      iconBg: 'bg-gradient-to-br from-emerald-100 to-teal-100',
      iconColor: 'text-emerald-600',
      ringColor: 'focus:ring-emerald-500',
      glowColor: 'shadow-emerald-500/20',
      icon: (
        <FiCheckCircle className="w-8 h-8" />
      )
    }
  };

  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-50 p-3 xs:p-4 sm:p-5 md:p-6 animate-fadeIn safe-area-top safe-area-bottom"
      onClick={onClose}
      style={{ 
        WebkitBackdropFilter: 'blur(8px)',
        backdropFilter: 'blur(8px)'
      }}
    >
      <div 
        className={`
          bg-white rounded-2xl xs:rounded-3xl shadow-2xl w-[95vw] max-w-[95vw] xs:w-full xs:max-w-sm sm:max-w-md
          transform transition-all duration-500 animate-scaleIn
          ${typeStyles[type].glowColor} shadow-2xl
          ${isAnimating ? 'scale-95' : 'scale-100'}
          max-h-[85vh] landscape:max-h-[90vh] overflow-hidden flex flex-col
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Decorative header gradient */}
        <div className={`h-1.5 xs:h-2 rounded-t-2xl xs:rounded-t-3xl bg-gradient-to-r ${typeStyles[type].gradient} flex-shrink-0`} />
        
        <div className="p-5 xs:p-6 sm:p-7 md:p-8 overflow-y-auto mobile-scroll-y">
          {/* Icon with animation */}
          <div className="relative">
            <div className={`
              w-16 h-16 xs:w-18 xs:h-18 sm:w-20 sm:h-20 mx-auto ${typeStyles[type].iconBg} rounded-full 
              flex items-center justify-center
              transform transition-all duration-500
              hover:scale-110 hover:rotate-12
              ${typeStyles[type].iconColor}
            `}>
              <div className="w-6 h-6 xs:w-7 xs:h-7 sm:w-8 sm:h-8">
                {typeStyles[type].icon}
              </div>
            </div>
            {/* Pulse effect */}
            <div className={`
              absolute inset-0 w-16 h-16 xs:w-18 xs:h-18 sm:w-20 sm:h-20 mx-auto rounded-full 
              ${typeStyles[type].iconBg} opacity-75
              animate-ping
            `} style={{ animationDuration: '2s' }} />
          </div>
          
          {/* Title - Responsive Text */}
          <h3 className="mt-4 xs:mt-5 sm:mt-6 responsive-text-xl xs:text-lg sm:text-xl md:text-2xl font-bold text-gray-900 text-center leading-tight">
            {title}
          </h3>
          
          {/* Message - Responsive Text */}
          <p className="mt-2 xs:mt-3 responsive-text-sm xs:text-sm sm:text-base text-gray-600 text-center leading-relaxed px-1 xs:px-2">
            {message}
          </p>
          
          {/* Buttons - Stack on Mobile, Row on Desktop */}
          <div className="mt-6 xs:mt-7 sm:mt-8 flex flex-col portrait:flex-col landscape:flex-row gap-2.5 xs:gap-3">
            <button
              onClick={handleConfirm}
              disabled={isLoading}
              className={`
                flex-1 px-4 xs:px-5 sm:px-6 py-3 xs:py-3.5 text-white responsive-text-sm xs:text-sm sm:text-base font-semibold rounded-lg xs:rounded-xl
                transform transition-all duration-200
                focus:outline-none focus:ring-4 focus:ring-offset-2
                ${typeStyles[type].confirmButton}
                ${typeStyles[type].ringColor}
                hover:scale-105 active:scale-95
                disabled:opacity-50 disabled:cursor-not-allowed
                flex items-center justify-center gap-2
                mobile-touch-target
              `}
            >
              {isLoading ? (
                <>
                  <svg className="animate-spin h-4 w-4 xs:h-5 xs:w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  <span className="mobile-truncate">กำลังดำเนินการ...</span>
                </>
              ) : (
                <span className="mobile-truncate">{confirmText}</span>
              )}
            </button>
            
            <button
              onClick={onClose}
              disabled={isLoading}
              className="
                flex-1 px-4 xs:px-5 sm:px-6 py-3 xs:py-3.5 text-gray-700 responsive-text-sm xs:text-sm sm:text-base font-semibold rounded-lg xs:rounded-xl
                bg-gray-100 hover:bg-gray-200
                transform transition-all duration-200
                focus:outline-none focus:ring-4 focus:ring-gray-300 focus:ring-offset-2
                hover:scale-105 active:scale-95
                disabled:opacity-50 disabled:cursor-not-allowed
                mobile-touch-target mobile-truncate
              "
            >
              {cancelText}
            </button>
          </div>
        </div>
      </div>
      
      <style>{`
        @keyframes fadeIn {
          from {
            opacity: 0;
          }
          to {
            opacity: 1;
          }
        }
        
        @keyframes scaleIn {
          from {
            opacity: 0;
            transform: scale(0.9) translateY(-20px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
        
        .animate-fadeIn {
          animation: fadeIn 0.3s ease-out forwards;
        }
        
        .animate-scaleIn {
          animation: scaleIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }
      `}</style>
    </div>
  );
};

export default Modal;