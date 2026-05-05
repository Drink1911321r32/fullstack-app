import React, { useState, useEffect, useRef } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { 
  FiMenu, FiX, FiHome, FiBox, FiUsers, FiSettings, FiLogOut, FiBell, 
  FiPackage, FiBarChart, FiGrid, FiLayers, FiTrendingUp, FiCreditCard,
  FiArchive, FiShoppingCart, FiRepeat, FiUser, FiClock, FiBookOpen,
  FiChevronDown, FiChevronRight
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import ConfirmLogoutModal from '../common/ConfirmLogoutModal';
import NotificationBadge from '../common/NotificationBadge';
import { useNotification } from '../../contexts/NotificationContext';
import { STORAGE_KEYS } from '../../constants';

const AdminLayout = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isMobileView, setIsMobileView] = useState(window.innerWidth < 1024);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [expandedMenus, setExpandedMenus] = useState({});
  const { unreadCount } = useNotification();
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleResize = () => {
      const isMobile = window.innerWidth < 1024;
      setIsMobileView(isMobile);
      if (!isMobile) {
        setIsSidebarOpen(true);
      } else {
        setIsSidebarOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    handleResize();
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const loadUserData = () => {
      const userData = localStorage.getItem(STORAGE_KEYS.USER);
      if (userData) {
        try {
          setUser(JSON.parse(userData));
        } catch (error) {
          console.error('Error parsing user data:', error);
        }
      } else {
        navigate('/login');
      }
    };

    loadUserData();

    // Listen for storage changes (when profile is updated)
    window.addEventListener('storage', loadUserData);
    
    return () => {
      window.removeEventListener('storage', loadUserData);
    };
  }, [navigate, location.pathname]); // Re-check when route changes

  const handleLogout = () => {
    setIsLogoutModalOpen(true);
  };

  const confirmLogout = () => {
    setIsLogoutModalOpen(false);
    localStorage.removeItem(STORAGE_KEYS.TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER);
    localStorage.removeItem('rememberMe');
    toast.success('ออกจากระบบสำเร็จ');
    navigate('/login');
  };

  const cancelLogout = () => {
    setIsLogoutModalOpen(false);
  };

  const isActive = (path) => location.pathname === path;

  const getPageTitle = () => {
    const path = location.pathname;
    const titles = {
      '/admin': 'หน้าหลัก',
      '/admin/dashboard': 'หน้าหลัก',
      '/admin/users': 'จัดการผู้ใช้งาน',
      '/admin/faculties-majors': 'จัดการคณะและสาขา',
      '/admin/inventory': 'คลังอุปกรณ์',
      '/admin/add-category': 'เพิ่มหมวดหมู่',
      '/admin/add-equipment': 'เพิ่มอุปกรณ์',
      '/admin/borrowing': 'จัดการการยืม-คืน',
      '/admin/return': 'การคืนอุปกรณ์',
      '/admin/disbursement': 'จัดการการเบิกจ่าย',
      '/admin/disbursement-history': 'ประวัติการเบิกจ่าย',
      '/admin/borrowing-history': 'ประวัติการยืม-คืน',
      '/admin/credit-management': 'จัดการเครดิต',
      '/admin/credit-history': 'ประวัติการเปลี่ยนแปลงเครดิต',
      '/admin/notifications': 'การแจ้งเตือน',
      '/admin/reports': 'รายงานและสถิติ',
      '/admin/profile': 'โปรไฟล์',
      '/admin/settings': 'ตั้งค่าระบบ'
    };
    return titles[path] || 'ส่วนของผู้ดูแลระบบ';
  };

  const getPageSubtitle = () => {
    const path = location.pathname;
    const subtitles = {
      '/admin': 'Admin Dashboard',
      '/admin/dashboard': 'Admin Dashboard',
      '/admin/users': 'User Management',
      '/admin/faculties-majors': 'Faculties & Majors Management',
      '/admin/inventory': 'Inventory System',
      '/admin/add-category': 'Add Category',
      '/admin/add-equipment': 'Add Equipment',
      '/admin/borrowing': 'Borrowing Management',
      '/admin/return': 'Equipment Return',
      '/admin/disbursement': 'Disbursement Management',
      '/admin/disbursement-history': 'Disbursement History',
      '/admin/borrowing-history': 'Borrowing History',
      '/admin/credit-management': 'Credit Management',
      '/admin/credit-history': 'Credit History',
      '/admin/notifications': 'Notifications',
      '/admin/reports': 'Reports & Statistics',
      '/admin/profile': 'Admin Profile',
      '/admin/settings': 'System Settings'
    };
    return subtitles[path] || 'Admin Dashboard';
  };

  const toggleMenu = (menuKey) => {
    setExpandedMenus(prev => {
      // ถ้าเมนูที่กดอยู่ในสถานะเปิดอยู่แล้ว ให้ปิดมัน
      if (prev[menuKey]) {
        return {
          ...prev,
          [menuKey]: false
        };
      }
      // ถ้าเมนูที่กดยังปิดอยู่ ให้ปิดเมนูอื่นทั้งหมดแล้วเปิดเฉพาะเมนูที่กด
      return {
        [menuKey]: true
      };
    });
  };

  const isMenuExpanded = (menuKey) => {
    return expandedMenus[menuKey] || false;
  };

  const menuItems = [
    // Dashboard
    { path: '/admin/dashboard', icon: FiHome, label: 'หน้าหลัก', type: 'single', color: 'blue' },
    
    // การจัดการธุรกรรม
    { 
      label: 'จัดการธุรกรรม',
      icon: FiBox,
      type: 'group',
      key: 'transactions',
      color: 'green',
      children: [
        { path: '/admin/borrowing', icon: FiBox, label: 'การยืม-คืน' },
        { path: '/admin/return', icon: FiRepeat, label: 'การคืนอุปกรณ์' },
        { path: '/admin/disbursement', icon: FiShoppingCart, label: 'การเบิกจ่าย' }
      ]
    },
    
    // จัดการอุปกรณ์
    { 
      label: 'จัดการอุปกรณ์',
      icon: FiPackage,
      type: 'group',
      key: 'equipment',
      color: 'purple',
      children: [
        { path: '/admin/inventory', icon: FiGrid, label: 'คลังอุปกรณ์' },
        { path: '/admin/add-equipment', icon: FiPackage, label: 'เพิ่มอุปกรณ์' },
        { path: '/admin/add-category', icon: FiLayers, label: 'จัดการหมวดหมู่' }
      ]
    },
    
    // จัดการเครดิต
    { 
      label: 'จัดการเครดิต',
      icon: FiCreditCard,
      type: 'group',
      key: 'credit',
      color: 'yellow',
      children: [
        { path: '/admin/credit-management', icon: FiCreditCard, label: 'จัดการเครดิต' },
        { path: '/admin/credit-history', icon: FiClock, label: 'ประวัติเครดิต' }
      ]
    },
    
    // ประวัติ
    { 
      label: 'ประวัติ',
      icon: FiClock,
      type: 'group',
      key: 'history',
      color: 'orange',
      children: [
        { path: '/admin/borrowing-history', icon: FiBox, label: 'ประวัติการยืม-คืน' },
        { path: '/admin/disbursement-history', icon: FiArchive, label: 'ประวัติการเบิกจ่าย' }
      ]
    },
    
    // จัดการผู้ใช้งาน
    { 
      label: 'จัดการผู้ใช้งาน',
      icon: FiUsers,
      type: 'group',
      key: 'users',
      color: 'pink',
      children: [
        { path: '/admin/users', icon: FiUsers, label: 'จัดการผู้ใช้งาน' },
        { path: '/admin/faculties-majors', icon: FiBookOpen, label: 'จัดการคณะ/สาขา' }
      ]
    },
    
    // รายงานและแจ้งเตือน
    { path: '/admin/notifications', icon: FiBell, label: 'การแจ้งเตือน', type: 'single', color: 'red' },
    { path: '/admin/reports', icon: FiBarChart, label: 'รายงานและสถิติ', type: 'single', color: 'cyan' },
    
    // ตั้งค่า
    { path: '/admin/settings', icon: FiSettings, label: 'ตั้งค่าระบบ', type: 'single', color: 'gray' }
  ];

  const getColorClasses = (color) => {
    const colors = {
      blue: 'border-blue-400',
      green: 'border-green-400',
      purple: 'border-purple-400',
      yellow: 'border-yellow-400',
      orange: 'border-orange-400',
      pink: 'border-pink-400',
      red: 'border-red-400',
      cyan: 'border-cyan-400',
      gray: 'border-gray-400'
    };
    return colors[color] || 'border-indigo-400';
  };

  return (
    <div className="flex h-screen bg-gray-100">
      {/* Overlay for mobile */}
      {isSidebarOpen && isMobileView && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        ></div>
      )}

      {/* Sidebar */}
      <aside className={`fixed lg:static inset-y-0 left-0 z-50 lg:z-auto w-64 bg-gradient-to-b from-indigo-600 to-indigo-800 shadow-2xl transform ${
        isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 transition-transform duration-300 ease-in-out flex flex-col safe-area-top safe-area-bottom`}>
        {/* Sidebar Header */}
        <div className="flex items-center justify-between h-14 sm:h-16 px-3 xs:px-4 sm:px-6 border-b border-indigo-500/30 flex-shrink-0">
          <h1 className="text-xs xs:text-sm sm:text-base lg:text-lg font-bold text-white truncate">ระบบยืม-คืนและเบิกจ่าย</h1>
          {isMobileView && (
            <button 
              onClick={() => setIsSidebarOpen(false)} 
              className="text-white focus:outline-none mobile-touch-target"
            >
              <FiX className="h-5 w-5 sm:h-6 sm:w-6" />
            </button>
          )}
        </div>

        {/* Navigation Menu */}
        <nav className="mt-3 sm:mt-6 px-2 xs:px-3 sm:px-4 flex-1 overflow-y-auto">
          <div className="space-y-1 sm:space-y-2">
            {menuItems.map((item, index) => (
              <div key={item.path || item.key || index}>
                {item.type === 'single' ? (
                  // Single Menu Item with Color Border
                  <Link
                    to={item.path}
                    className={`flex items-center px-2 xs:px-3 sm:px-4 py-2 xs:py-2.5 sm:py-3 text-2xs xs:text-xs sm:text-sm font-medium rounded-lg transition-all duration-200 border-l-4 ${getColorClasses(item.color)} ${
                      isActive(item.path)
                        ? 'bg-white text-indigo-700 shadow-md'
                        : 'text-white hover:bg-indigo-700/50 border-opacity-50'
                    } mobile-touch-target`}
                    onClick={() => isMobileView && setIsSidebarOpen(false)}
                  >
                    <item.icon className={`mr-2 xs:mr-2.5 sm:mr-3 h-4 w-4 xs:h-4.5 xs:w-4.5 sm:h-5 sm:w-5 ${
                      isActive(item.path) ? 'text-indigo-700' : 'text-indigo-200'
                    }`} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                ) : (
                  // Group Menu Item with Children and Color Border
                  <div className={`border-l-4 ${getColorClasses(item.color)} rounded-lg overflow-hidden bg-indigo-700/20`}>
                    <button
                      onClick={() => toggleMenu(item.key)}
                      className="w-full flex items-center justify-between px-2 xs:px-3 sm:px-4 py-2 xs:py-2.5 sm:py-3 text-2xs xs:text-xs sm:text-sm font-medium transition-all duration-200 text-white hover:bg-indigo-700/50 mobile-touch-target"
                    >
                      <div className="flex items-center min-w-0">
                        <item.icon className="mr-2 xs:mr-2.5 sm:mr-3 h-4 w-4 xs:h-4.5 xs:w-4.5 sm:h-5 sm:w-5 text-indigo-200 flex-shrink-0" />
                        <span className="font-semibold truncate">{item.label}</span>
                      </div>
                      {isMenuExpanded(item.key) ? (
                        <FiChevronDown className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-indigo-200 flex-shrink-0" />
                      ) : (
                        <FiChevronRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-indigo-200 flex-shrink-0" />
                      )}
                    </button>
                    
                    {/* Submenu Items */}
                    {isMenuExpanded(item.key) && (
                      <div className="bg-indigo-800/30 pb-1 sm:pb-2">
                        <div className="ml-3 xs:ml-4 sm:ml-6 mr-1 xs:mr-1.5 sm:mr-2 space-y-0.5 sm:space-y-1">
                          {item.children.map((child) => (
                            <Link
                              key={child.path}
                              to={child.path}
                              className={`flex items-center px-2 xs:px-2.5 sm:px-3 py-1.5 xs:py-2 sm:py-2 text-2xs xs:text-xs sm:text-sm font-medium rounded-lg transition-all duration-200 ${
                                isActive(child.path)
                                  ? 'bg-white text-indigo-700 shadow-md'
                                  : 'text-white hover:bg-indigo-700/50'
                              } mobile-touch-target`}
                              onClick={() => isMobileView && setIsSidebarOpen(false)}
                            >
                              <child.icon className={`mr-2 xs:mr-2.5 sm:mr-3 h-3.5 w-3.5 xs:h-4 xs:w-4 sm:h-4 sm:w-4 ${
                                isActive(child.path) ? 'text-indigo-700' : 'text-indigo-200'
                              }`} />
                              <span className="truncate">{child.label}</span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
                
                {/* Separator between menu groups */}
                {index < menuItems.length - 1 && item.type === 'group' && (
                  <div className="my-2 border-t border-indigo-500/20"></div>
                )}
              </div>
            ))}
          </div>
        </nav>

        {/* User Info in Sidebar (Mobile) */}
        {isMobileView && user && (
          <div className="p-2 xs:p-3 sm:p-4 border-t border-indigo-500/30 flex-shrink-0 bg-gradient-to-b from-indigo-800 to-indigo-900">
            <div className="flex items-center space-x-2 xs:space-x-2.5 sm:space-x-3">
              <div className="flex-shrink-0">
                {user.profile_image ? (
                  <img 
                    src={user.profile_image}
                    alt="Profile" 
                    className="w-8 h-8 xs:w-9 xs:h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-indigo-400"
                  />
                ) : (
                  <div className="w-8 h-8 xs:w-9 xs:h-9 sm:w-10 sm:h-10 rounded-full bg-indigo-400 flex items-center justify-center text-white font-bold text-xs xs:text-sm">
                    {user.first_name?.charAt(0).toUpperCase() || 'A'}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-2xs xs:text-xs sm:text-sm font-medium text-white truncate">
                  {user.first_name} {user.last_name}
                </p>
                <p className="text-3xs xs:text-2xs sm:text-xs text-indigo-200 truncate">ผู้ดูแลระบบ</p>
              </div>
            </div>
          </div>
        )}
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navigation Bar */}
        <header className="bg-white shadow-sm z-10 safe-area-top">
          <div className="flex items-center justify-between h-14 xs:h-15 sm:h-16 px-3 xs:px-4 sm:px-4 lg:px-6">
            {/* Left: Menu Button & Page Title */}
            <div className="flex items-center space-x-2 xs:space-x-3 sm:space-x-4 min-w-0">
              <button
                onClick={() => setIsSidebarOpen(!isSidebarOpen)}
                className="text-gray-500 hover:text-gray-700 focus:outline-none lg:hidden mobile-touch-target"
              >
                <FiMenu className="h-5 w-5 xs:h-5.5 xs:w-5.5 sm:h-6 sm:w-6" />
              </button>
              <div className="min-w-0">
                <h2 className="text-sm xs:text-base sm:text-lg lg:text-xl font-bold text-gray-800 truncate">{getPageTitle()}</h2>
                <p className="text-2xs xs:text-xs sm:text-xs text-gray-500 truncate hidden xs:block">{getPageSubtitle()}</p>
              </div>
            </div>

            {/* Right: Notifications & User Menu */}
            <div className="flex items-center space-x-2 xs:space-x-3 sm:space-x-4">
              {/* Notifications */}
              <NotificationBadge />

              {/* User Dropdown */}
              {user && (
                <div className="relative" ref={dropdownRef}>
                  <button
                    onClick={() => setIsDropdownOpen(!isDropdownOpen)}
                    className="flex items-center space-x-2 sm:space-x-3 focus:outline-none mobile-touch-target"
                  >
                    <div className="hidden md:block text-right">
                      <p className="text-xs sm:text-sm font-medium text-gray-700 truncate max-w-[120px] lg:max-w-none">
                        {user.first_name} {user.last_name}
                      </p>
                      <p className="text-2xs sm:text-xs text-gray-500">ผู้ดูแลระบบ</p>
                    </div>
                    {user.profile_image ? (
                      <img 
                        src={user.profile_image}
                        alt="Profile" 
                        className="w-8 h-8 xs:w-9 xs:h-9 sm:w-10 sm:h-10 rounded-full object-cover border-2 border-indigo-600"
                      />
                    ) : (
                      <div className="w-8 h-8 xs:w-9 xs:h-9 sm:w-10 sm:h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white font-bold text-xs xs:text-sm">
                        {user.first_name?.charAt(0).toUpperCase() || 'A'}
                      </div>
                    )}
                  </button>

                  {/* Dropdown Menu */}
                  {isDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-44 xs:w-48 bg-white rounded-lg sm:rounded-xl shadow-lg py-1 sm:py-2 border border-gray-200 z-50">
                      <Link
                        to="/admin/profile"
                        className="flex items-center px-3 xs:px-4 py-2 text-2xs xs:text-xs sm:text-sm text-gray-700 hover:bg-gray-100 mobile-touch-target"
                        onClick={() => setIsDropdownOpen(false)}
                      >
                        <FiUser className="mr-2 xs:mr-3 h-3.5 w-3.5 xs:h-4 xs:w-4" />
                        โปรไฟล์
                      </Link>
                      <Link
                        to="/admin/settings"
                        className="flex items-center px-3 xs:px-4 py-2 text-2xs xs:text-xs sm:text-sm text-gray-700 hover:bg-gray-100 mobile-touch-target"
                        onClick={() => setIsDropdownOpen(false)}
                      >
                        <FiSettings className="mr-2 xs:mr-3 h-3.5 w-3.5 xs:h-4 xs:w-4" />
                        ตั้งค่า
                      </Link>
                      <hr className="my-1 sm:my-2" />
                      <button
                        onClick={handleLogout}
                        className="flex items-center w-full px-3 xs:px-4 py-2 text-2xs xs:text-xs sm:text-sm text-red-600 hover:bg-red-50 mobile-touch-target"
                      >
                        <FiLogOut className="mr-2 xs:mr-3 h-3.5 w-3.5 xs:h-4 xs:w-4" />
                        ออกจากระบบ
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto bg-gray-50 p-2 xs:p-3 sm:p-4 lg:p-6 safe-area-bottom">
          <Outlet />
        </main>
      </div>

      {/* Logout Confirmation Modal */}
      <ConfirmLogoutModal
        isOpen={isLogoutModalOpen}
        onConfirm={confirmLogout}
        onCancel={cancelLogout}
      />
    </div>
  );
};

export default AdminLayout;
