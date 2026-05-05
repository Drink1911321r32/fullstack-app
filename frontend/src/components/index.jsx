import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { FiMenu, FiX, FiChevronRight, FiCheck, FiUsers, FiPackage, FiClipboard, FiChevronDown, FiBookOpen, FiBriefcase } from 'react-icons/fi';
import { STORAGE_KEYS } from '../constants';
import axios from 'axios';

const Welcome = () => {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [userRole, setUserRole] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [systemName, setSystemName] = useState('ระบบยืม-คืนและเบิกจ่ายวัสดุ');
  const [showRegisterDropdown, setShowRegisterDropdown] = useState(false);
  const [showMobileRegisterDropdown, setShowMobileRegisterDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const mobileDropdownRef = useRef(null);

  useEffect(() => {
    const token = localStorage.getItem(STORAGE_KEYS.TOKEN);
    const userData = localStorage.getItem(STORAGE_KEYS.USER);
    
    if (token && userData) {
      try {
        const user = JSON.parse(userData);
        setIsLoggedIn(true);
        setUserRole(user.role || 'user');
      } catch (error) {
        setIsLoggedIn(false);
      }
    }
    
    // ดึงชื่อระบบ
    const fetchSystemName = async () => {
      try {
        const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
        const response = await axios.get(`${API_URL}/api/users/settings/public/system_name`);
        if (response.data && response.data.success) {
          setSystemName(response.data.data.setting_value);
        }
      } catch (error) {
        // Use default
      }
    };
    fetchSystemName();

    // Handle click outside to close dropdowns
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowRegisterDropdown(false);
      }
      if (mobileDropdownRef.current && !mobileDropdownRef.current.contains(event.target)) {
        setShowMobileRegisterDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleLogin = () => navigate('/login');
  const handleRegister = (userType = 'student') => {
    navigate('/register', { state: { userType } });
    setShowRegisterDropdown(false);
    setShowMobileRegisterDropdown(false);
  };
  const handleDashboard = () => {
    if (userRole === 'admin') navigate('/admin/dashboard');
    else navigate('/user/dashboard');
  };

  return (
    <div className="min-h-screen min-h-[100dvh] bg-gradient-to-b from-gray-50 to-white flex flex-col safe-area-top safe-area-bottom">
      <header className="sticky top-0 z-10 bg-white shadow-md">
        <div className="max-w-7xl mx-auto px-3 xs:px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-14 xs:h-16 sm:h-18 items-center gap-2 xs:gap-3">
            <Link to="/" className="flex items-center min-w-0 flex-shrink mr-2 xs:mr-3 sm:mr-0 sm:flex-none max-w-[60%] xs:max-w-[65%] sm:max-w-none">
              <img 
                className="h-6 xs:h-7 sm:h-8 md:h-9 lg:h-10 w-auto flex-shrink-0" 
                src="https://cdn-icons-png.flaticon.com/512/2271/2271068.png" 
                alt="Logo" 
              />
              <span 
                className="ml-1.5 xs:ml-2 responsive-text-xs xs:text-xs sm:text-sm md:text-base lg:text-lg xl:text-xl font-bold text-indigo-600 truncate"
                title={systemName}
              >
                {systemName}
              </span>
            </Link>
            
            <div className="hidden md:flex md:items-center md:space-x-4 lg:space-x-6 flex-shrink-0">
              <Link to="/about" className="text-gray-600 hover:text-indigo-600 px-2 lg:px-3 py-2 responsive-text-sm text-sm font-medium whitespace-nowrap">เกี่ยวกับ</Link>
              <Link to="/contact" className="text-gray-600 hover:text-indigo-600 px-2 lg:px-3 py-2 responsive-text-sm text-sm font-medium whitespace-nowrap">ติดต่อ</Link>
              
              {isLoggedIn ? (
                <button 
                  onClick={handleDashboard} 
                  className="px-3 lg:px-4 py-2 responsive-text-sm text-sm font-medium rounded-full text-white bg-indigo-600 hover:bg-indigo-700 mobile-touch-target whitespace-nowrap"
                >
                  หน้าหลัก
                </button>
              ) : (
                <div className="flex space-x-2 lg:space-x-3">
                  <button 
                    onClick={handleLogin} 
                    className="px-3 lg:px-4 py-2 responsive-text-sm text-sm font-medium rounded-full text-indigo-600 border border-indigo-600 hover:bg-indigo-50 mobile-touch-target whitespace-nowrap"
                  >
                    เข้าสู่ระบบ
                  </button>
                  <div className="relative" ref={dropdownRef}>
                    <button 
                      onClick={() => setShowRegisterDropdown(!showRegisterDropdown)}
                      className="px-3 lg:px-4 py-2 responsive-text-sm text-sm font-medium rounded-full text-white bg-indigo-600 hover:bg-indigo-700 flex items-center gap-1 mobile-touch-target whitespace-nowrap"
                    >
                      สมัครสมาชิก
                      <FiChevronDown className={`transition-transform duration-200 ${showRegisterDropdown ? 'rotate-180' : ''}`} />
                    </button>
                    {showRegisterDropdown && (
                      <div className="absolute right-0 mt-3 w-56 bg-white rounded-xl shadow-2xl z-20 border border-gray-100 overflow-hidden animate-fadeIn">
                        <div className="py-2">
                          <button
                            onClick={() => handleRegister('student')}
                            className="group flex items-center w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiUsers className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="font-semibold text-gray-800 group-hover:text-indigo-600">นักศึกษา</div>
                              <div className="text-xs text-gray-500">สำหรับนักศึกษา</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleRegister('teacher')}
                            className="group flex items-center w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 text-purple-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiBookOpen className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="font-semibold text-gray-800 group-hover:text-purple-600">อาจารย์</div>
                              <div className="text-xs text-gray-500">สำหรับอาจารย์</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleRegister('staff')}
                            className="group flex items-center w-full text-left px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-pink-100 text-pink-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiBriefcase className="h-4 w-4" />
                            </div>
                            <div>
                              <div className="font-semibold text-gray-800 group-hover:text-pink-600">เจ้าหน้าที่</div>
                              <div className="text-xs text-gray-500">สำหรับเจ้าหน้าที่</div>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
            
            <div className="flex md:hidden flex-shrink-0">
              <button 
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)} 
                className="p-2 rounded-md text-gray-700 hover:text-indigo-600 mobile-touch-target"
                aria-label={mobileMenuOpen ? "ปิดเมนู" : "เปิดเมนู"}
              >
                {mobileMenuOpen ? <FiX className="h-5 w-5 xs:h-6 xs:w-6" /> : <FiMenu className="h-5 w-5 xs:h-6 xs:w-6" />}
              </button>
            </div>
          </div>
        </div>
        
        {mobileMenuOpen && (
          <div className="md:hidden bg-white shadow-lg animate-fadeIn">
            <div className="px-3 xs:px-4 pt-2 pb-3 space-y-1">
              <Link 
                to="/about" 
                className="block px-3 py-2.5 rounded-md responsive-text-base text-base text-gray-700 hover:text-indigo-600 hover:bg-indigo-50 mobile-touch-target"
                onClick={() => setMobileMenuOpen(false)}
              >
                เกี่ยวกับ
              </Link>
              <Link 
                to="/contact" 
                className="block px-3 py-2.5 rounded-md responsive-text-base text-base text-gray-700 hover:text-indigo-600 hover:bg-indigo-50 mobile-touch-target"
                onClick={() => setMobileMenuOpen(false)}
              >
                ติดต่อ
              </Link>
            </div>
            <div className="pt-4 pb-4 border-t border-gray-200 px-4 xs:px-5">
              {isLoggedIn ? (
                <button 
                  onClick={handleDashboard} 
                  className="w-full py-2.5 px-4 rounded-full text-white bg-indigo-600 hover:bg-indigo-700 mobile-touch-target responsive-text-base"
                >
                  หน้าหลัก
                </button>
              ) : (
                <div className="space-y-3">
                  <button 
                    onClick={handleLogin} 
                    className="w-full py-2.5 px-4 rounded-full text-indigo-600 border border-indigo-600 hover:bg-indigo-50 mobile-touch-target responsive-text-base"
                  >
                    เข้าสู่ระบบ
                  </button>
                  <div className="relative" ref={mobileDropdownRef}>
                    <button 
                      onClick={() => setShowMobileRegisterDropdown(!showMobileRegisterDropdown)}
                      className="w-full py-2.5 px-4 rounded-full text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2 mobile-touch-target responsive-text-base"
                    >
                      สมัครสมาชิก
                      <FiChevronDown className={`transition-transform duration-200 ${showMobileRegisterDropdown ? 'rotate-180' : ''}`} />
                    </button>
                    {showMobileRegisterDropdown && (
                      <div className="mt-3 bg-white rounded-xl shadow-xl border border-gray-100 overflow-hidden animate-fadeIn">
                        <div className="py-2">
                          <button
                            onClick={() => handleRegister('student')}
                            className="group flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 text-indigo-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiUsers className="h-4 w-4" />
                            </div>
                            <div className="text-left">
                              <div className="font-semibold text-gray-800 group-hover:text-indigo-600">นักศึกษา</div>
                              <div className="text-xs text-gray-500">สำหรับนักศึกษา</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleRegister('teacher')}
                            className="group flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-purple-100 text-purple-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiBookOpen className="h-4 w-4" />
                            </div>
                            <div className="text-left">
                              <div className="font-semibold text-gray-800 group-hover:text-purple-600">อาจารย์</div>
                              <div className="text-xs text-gray-500">สำหรับอาจารย์</div>
                            </div>
                          </button>
                          <button
                            onClick={() => handleRegister('staff')}
                            className="group flex items-center w-full px-4 py-3 text-sm text-gray-700 hover:bg-gradient-to-r hover:from-indigo-50 hover:to-purple-50 transition-all duration-200"
                          >
                            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-pink-100 text-pink-600 mr-3 group-hover:scale-110 transition-transform">
                              <FiBriefcase className="h-4 w-4" />
                            </div>
                            <div className="text-left">
                              <div className="font-semibold text-gray-800 group-hover:text-pink-600">เจ้าหน้าที่</div>
                              <div className="text-xs text-gray-500">สำหรับเจ้าหน้าที่</div>
                            </div>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <div className="flex-grow flex flex-col md:flex-row items-center max-w-7xl mx-auto px-4 xs:px-5 sm:px-6 lg:px-8 py-6 xs:py-8 sm:py-12 md:py-16 lg:py-24 gap-6 sm:gap-8 md:gap-12">
        <div className="md:w-1/2 w-full text-center md:text-left">
          {/* Hero Title - ใช้ flex และ flex-wrap เพื่อควบคุมการแสดงผล */}
          <h1 className="responsive-text-lg xs:text-lg sm:text-xl md:text-2xl lg:text-3xl xl:text-4xl font-extrabold mb-3 xs:mb-4 sm:mb-5 leading-tight">
            <span className="text-gray-900 whitespace-nowrap">{systemName}</span>{' '}
            <span className="text-indigo-600 whitespace-nowrap">ออนไลน์</span>
          </h1>
          
          <p className="mt-2 xs:mt-3 sm:mt-4 responsive-text-sm xs:text-sm sm:text-base md:text-lg text-gray-500 leading-relaxed px-0 xs:px-2 sm:px-0 max-w-2xl mx-auto md:mx-0">
            ระบบจัดการการยืม-คืนอุปกรณ์และเบิกวัสดุสิ้นเปลืองออนไลน์{' '}
            <span className="hidden xs:inline">ช่วยให้การจัดการเป็นไปอย่างมีระบบ สะดวก รวดเร็ว และมีประสิทธิภาพ</span>
            <span className="block xs:hidden mt-1">ช่วยให้การจัดการเป็นไปอย่างมีระบบ สะดวก รวดเร็ว และมีประสิทธิภาพ</span>
          </p>
          
          <div className="mt-6 xs:mt-7 sm:mt-8 flex flex-col portrait:flex-col landscape:flex-row sm:flex-row gap-3 justify-center md:justify-start px-0 xs:px-2 sm:px-0">
            {isLoggedIn ? (
              <button 
                onClick={handleDashboard} 
                className="w-full sm:w-auto px-5 xs:px-6 py-2.5 xs:py-3 responsive-text-base text-base font-medium rounded-full text-white bg-indigo-600 hover:bg-indigo-700 mobile-touch-target flex items-center justify-center gap-2 shadow-lg hover:shadow-xl transition-all"
              >
                ไปที่หน้าหลัก <FiChevronRight className="inline" />
              </button>
            ) : (
              <>
                <button 
                  onClick={handleLogin}
                  className="w-full sm:w-auto px-5 xs:px-6 py-2.5 xs:py-3 responsive-text-sm xs:text-sm sm:text-base font-medium rounded-full text-white bg-indigo-600 hover:bg-indigo-700 flex items-center justify-center gap-2 mobile-touch-target shadow-lg hover:shadow-xl transition-all"
                >
                  เริ่มต้นใช้งาน <FiChevronRight className="inline" />
                </button>
                <button 
                  onClick={handleLogin} 
                  className="w-full sm:w-auto px-5 xs:px-6 py-2.5 xs:py-3 responsive-text-sm xs:text-sm sm:text-base font-medium rounded-full text-gray-700 border-2 border-gray-300 bg-white hover:bg-gray-50 hover:border-gray-400 mobile-touch-target transition-all"
                >
                  เข้าสู่ระบบ
                </button>
              </>
            )}
          </div>
        </div>
        
        <div className="md:w-1/2 w-full mt-6 xs:mt-8 sm:mt-10 md:mt-0">
          <img 
            src="https://img.freepik.com/free-vector/inventory-management-abstract-concept-illustration_335657-3842.jpg" 
            alt="ระบบยืม-คืน" 
            className="w-full max-w-[280px] xs:max-w-xs sm:max-w-md md:max-w-full mx-auto rounded-2xl shadow-xl"
            loading="lazy"
          />
        </div>
      </div>

      <footer className="bg-white border-t border-gray-200 py-6 xs:py-7 sm:py-8 mt-auto safe-area-bottom">
        <div className="max-w-7xl mx-auto px-4 xs:px-5 sm:px-6 text-center">
          <p className="responsive-text-xs xs:text-xs sm:text-sm text-gray-500">&copy; 2025 {systemName}. สงวนลิขสิทธิ์.</p>
        </div>
      </footer>
    </div>
  );
};

export default Welcome;
