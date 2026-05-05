import React from 'react';

// Loading Spinner Component - รองรับทุกขนาด
export const LoadingSpinner = ({ size = 'md', color = 'blue' }) => {
  const sizeClasses = {
    xs: 'w-3 h-3',
    sm: 'w-4 h-4 xs:w-5 xs:h-5',
    md: 'w-5 h-5 xs:w-6 xs:h-6',
    lg: 'w-6 h-6 xs:w-7 xs:h-7 sm:w-8 sm:h-8',
    xl: 'w-8 h-8 xs:w-10 xs:h-10 sm:w-12 sm:h-12'
  };

  const colorClasses = {
    blue: 'text-blue-600',
    white: 'text-white',
    gray: 'text-gray-600',
    green: 'text-green-600',
    red: 'text-red-600',
    indigo: 'text-indigo-600',
    purple: 'text-purple-600'
  };

  return (
    <div className={`animate-spin ${sizeClasses[size]} ${colorClasses[color]} flex-shrink-0`}>
      <svg fill="none" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    </div>
  );
};

// Loading Button Component - รองรับ mobile touch
export const LoadingButton = ({ 
  loading, 
  children, 
  disabled, 
  className = '',
  loadingText = 'กำลังโหลด...',
  ...props 
}) => {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`
        relative inline-flex items-center justify-center
        mobile-touch-target min-h-[44px]
        ${loading ? 'cursor-not-allowed' : ''}
        ${className}
      `}
    >
      {loading && (
        <LoadingSpinner size="sm" color="white" />
      )}
      <span className={`${loading ? 'ml-2' : ''} mobile-truncate`}>
        {loading ? loadingText : children}
      </span>
    </button>
  );
};

// Full Page Loading Component - รองรับทุกขนาดหน้าจอ
export const PageLoading = ({ message = 'กำลังโหลด...' }) => {
  return (
    <div className="min-h-screen min-h-[100dvh] flex items-center justify-center bg-gray-50 px-4 safe-area-top safe-area-bottom">
      <div className="text-center">
        <LoadingSpinner size="xl" color="blue" />
        <p className="mt-3 xs:mt-4 responsive-text-sm xs:text-sm sm:text-base text-gray-600">{message}</p>
      </div>
    </div>
  );
};

// Overlay Loading Component - ปรับ responsive
export const OverlayLoading = ({ message = 'กำลังโหลด...' }) => {
  return (
    <div 
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4 safe-area-top safe-area-bottom"
      style={{
        WebkitBackdropFilter: 'blur(4px)',
        backdropFilter: 'blur(4px)'
      }}
    >
      <div className="bg-white rounded-lg xs:rounded-xl sm:rounded-2xl p-5 xs:p-6 sm:p-8 text-center shadow-2xl max-w-[90vw]">
        <LoadingSpinner size="lg" color="blue" />
        <p className="mt-3 xs:mt-4 responsive-text-sm xs:text-sm sm:text-base text-gray-700">{message}</p>
      </div>
    </div>
  );
};

// Table Loading Component - รองรับ mobile scroll
export const TableLoading = ({ columns = 4, rows = 5 }) => {
  return (
    <div className="animate-pulse overflow-x-auto mobile-scroll-x">
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <div key={rowIndex} className="border-b border-gray-200">
          <div className="px-3 xs:px-4 sm:px-6 py-3 xs:py-4 flex space-x-3 xs:space-x-4 min-w-[600px] xs:min-w-0">
            {Array.from({ length: columns }).map((_, colIndex) => (
              <div
                key={colIndex}
                className="flex-1 h-3 xs:h-4 bg-gray-200 rounded"
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// Card Loading Component - รองรับทุกขนาด
export const CardLoading = () => {
  return (
    <div className="animate-pulse">
      <div className="bg-white border border-gray-200 rounded-lg xs:rounded-xl sm:rounded-2xl p-4 xs:p-5 sm:p-6">
        <div className="h-3 xs:h-4 bg-gray-200 rounded w-3/4 mb-3 xs:mb-4" />
        <div className="h-2.5 xs:h-3 bg-gray-200 rounded w-1/2 mb-2" />
        <div className="h-2.5 xs:h-3 bg-gray-200 rounded w-2/3" />
      </div>
    </div>
  );
};

export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center p-4">
      <LoadingSpinner size="xl" color="blue" />
      <p className="mt-3 xs:mt-4 responsive-text-sm xs:text-sm sm:text-base text-gray-600 text-center">กำลังโหลด...</p>
    </div>
  );
}