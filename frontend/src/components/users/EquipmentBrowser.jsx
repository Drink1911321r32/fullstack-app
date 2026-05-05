import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiSearch, FiFilter, FiPackage, FiTag, FiRefreshCw, FiEye, 
  FiClock, FiCheckCircle, FiXCircle, FiAlertCircle, FiStar,
  FiGrid, FiList, FiMapPin, FiCreditCard, FiShoppingBag, FiRepeat
} from 'react-icons/fi';
import { equipmentAPI, equipmentTypeAPI } from '../../api/api';

const EquipmentBrowser = () => {
  const navigate = useNavigate();
  const [equipment, setEquipment] = useState([]);
  const [equipmentTypes, setEquipmentTypes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [usageTypeFilter, setUsageTypeFilter] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(8);
  const [selectedEquipment, setSelectedEquipment] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid or list
  const [sortBy, setSortBy] = useState('equipment_name');
  const [sortOrder, setSortOrder] = useState('asc');

  useEffect(() => {
    fetchEquipment();
    fetchEquipmentTypes();
  }, []);

  const fetchEquipment = async () => {
    try {
      setLoading(true);
      const response = await equipmentAPI.getAll();
      
      if (response && response.success && Array.isArray(response.data)) {
        setEquipment(response.data);
      } else if (Array.isArray(response)) {
        setEquipment(response);
      } else {
        setEquipment([]);
      }
    } catch (error) {
      console.error('Error fetching equipment:', error);
      setEquipment([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchEquipmentTypes = async () => {
    try {
      const response = await equipmentTypeAPI.getAll();
      if (response && response.success && Array.isArray(response.data)) {
        setEquipmentTypes(response.data);
      } else {
        setEquipmentTypes([]);
      }
    } catch (error) {
      console.error('Error fetching equipment types:', error);
      setEquipmentTypes([]);
    }
  };

  // ฟังก์ชันกรองและเรียงข้อมูล
  const getFilteredAndSortedEquipment = () => {
    let filtered = equipment.filter(item => {
      // แสดงเฉพาะอุปกรณ์ที่ยังมีคงเหลือ (ไม่เท่ากับ 0)
      const hasStock = (Number.parseInt(item.quantity_available, 10) || 0) > 0;
      if (!hasStock) {
        return false;
      }

      // กรองอุปกรณ์ที่สูญหายทั้งหมดออก (ไม่แสดงให้ user)
      const allItemsLost = item.usage_type === 'Loan' && 
                           item.actual_quantity > 0 && 
                           item.quantity_lost > 0 && 
                           item.quantity_lost === item.actual_quantity;
      
      if (allItemsLost) {
        return false; // ไม่แสดงอุปกรณ์ที่สูญหายหมดทุกชิ้น
      }

      // ค้นหาตามชื่อ, รุ่น, ประเภท
      const matchesSearch = searchTerm === '' || 
        item.equipment_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.model?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.type_name?.toLowerCase().includes(searchTerm.toLowerCase());

      // กรองตามสถานะ - ตรวจสอบจาก quantity แต่ละประเภท
      let matchesStatus = true;
      if (statusFilter !== 'all') {
        if (statusFilter === 'Available') {
          matchesStatus = (item.quantity_available || 0) > 0;
        } else if (statusFilter === 'Borrowed') {
          matchesStatus = (item.quantity_borrowed || 0) > 0;
        } else if (statusFilter === 'Repairing' || statusFilter === 'Maintenance') {
          matchesStatus = (item.quantity_maintenance || item.quantity_repairing || 0) > 0;
        } else if (statusFilter === 'Damaged') {
          matchesStatus = (item.quantity_damaged || 0) > 0;
        } else if (statusFilter === 'Lost') {
          matchesStatus = (item.quantity_lost || 0) > 0;
        }
      }
      
      // กรองตามประเภทอุปกรณ์
      const matchesType = typeFilter === 'all' || item.type_id?.toString() === typeFilter;
      
      // กรองตามประเภทการใช้งาน (ยืม-คืน หรือ เบิก-จ่าย)
      let matchesUsageType = true;
      if (usageTypeFilter !== 'all') {
        const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
        matchesUsageType = equipmentType?.usage_type === usageTypeFilter;
      }

      return matchesSearch && matchesStatus && matchesType && matchesUsageType;
    });

    // Sort
    filtered.sort((a, b) => {
      let aVal = a[sortBy];
      let bVal = b[sortBy];
      
      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = bVal.toLowerCase();
      }
      
      if (sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      } else {
        return aVal < bVal ? 1 : -1;
      }
    });

    return filtered;
  };

  // Pagination
  const filteredEquipment = getFilteredAndSortedEquipment();
  const totalPages = Math.ceil(filteredEquipment.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const currentEquipment = filteredEquipment.slice(startIndex, startIndex + itemsPerPage);

  // แปลงสถานะเป็นภาษาไทย
  const translateStatus = (status) => {
    const statusMap = {
      'Available': { text: 'พร้อมใช้งาน', color: 'green', icon: FiCheckCircle },
      'Borrowed': { text: 'ถูกยืม', color: 'yellow', icon: FiClock },
      'Reserved': { text: 'ถูกยืม', color: 'yellow', icon: FiClock },
      'Repairing': { text: 'อยู่ระหว่างซ่อมบำรุง', color: 'blue', icon: FiAlertCircle },
      'Maintenance': { text: 'อยู่ระหว่างซ่อมบำรุง', color: 'blue', icon: FiAlertCircle },
      'Damaged': { text: 'ชำรุด', color: 'red', icon: FiXCircle },
      'Lost': { text: 'สูญหาย', color: 'gray', icon: FiXCircle }
    };
    return statusMap[status] || { text: status, color: 'gray', icon: FiAlertCircle };
  };

  // นำทางไปหน้ารายละเอียดอุปกรณ์
  const viewEquipmentDetails = (item) => {
    setSelectedEquipment(item);
    setIsModalOpen(true);
  };

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  return (
    <div className="bg-gray-50 min-h-screen p-3 xs:p-4 sm:p-5 md:p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-4 xs:mb-5 sm:mb-6 md:mb-8">
          <div className="bg-gradient-to-r from-blue-600 to-indigo-600 rounded-lg xs:rounded-xl sm:rounded-2xl p-4 xs:p-5 sm:p-6 text-white shadow-xl">
            {/* Mobile Layout (single scrollable row) */}
            <div className="lg:hidden">
              <div className="flex items-center gap-2 sm:gap-3 overflow-x-auto pb-2 -mx-2 px-2 sm:mx-0 sm:px-0">
                <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
                  <div className="bg-white/20 backdrop-blur-sm p-2 sm:p-3 rounded-xl border border-white/30">
                    <FiPackage className="w-6 h-6 sm:w-8 sm:h-8 text-white" />
                  </div>
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-2xl font-bold text-white drop-shadow-lg whitespace-nowrap">Equipment Browser</h1>
                    <p className="text-blue-100 font-medium text-sm sm:text-base whitespace-nowrap">เรียกดูอุปกรณ์ในระบบ</p>
                    <div className="flex items-center mt-1 gap-2 text-xs sm:text-sm">
                      <span className="bg-white/20 px-2 sm:px-3 py-1 rounded-full border border-white/30 flex items-center whitespace-nowrap">
                        <FiStar className="w-3 h-3 sm:w-4 sm:h-4 mr-1 text-yellow-300" />
                        <span className="text-white font-semibold">สำหรับผู้ใช้งาน</span>
                      </span>
                      <span className="text-blue-100 font-medium whitespace-nowrap">
                        พบ <span className="text-white font-bold">{filteredEquipment.length}</span> รายการ
                      </span>
                    </div>
                  </div>
                </div>
                {/* Navigation Buttons */}
                <button
                  onClick={() => navigate('/user/borrow')}
                  className="bg-green-500 hover:bg-green-600 px-3 sm:px-4 py-2 sm:py-3 rounded-xl transition-all duration-300 border border-white/30 flex items-center gap-2 flex-shrink-0 whitespace-nowrap"
                >
                  <FiRepeat className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  <span className="text-white font-medium text-sm sm:text-base">ยืม-คืน</span>
                </button>
                <button
                  onClick={() => navigate('/user/disbursement')}
                  className="bg-purple-500 hover:bg-purple-600 px-3 sm:px-4 py-2 sm:py-3 rounded-xl transition-all duration-300 border border-white/30 flex items-center gap-2 flex-shrink-0 whitespace-nowrap"
                >
                  <FiShoppingBag className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                  <span className="text-white font-medium text-sm sm:text-base">เบิก-จ่าย</span>
                </button>
                <button
                  onClick={fetchEquipment}
                  className="bg-white/20 hover:bg-white/30 p-2 sm:p-3 rounded-xl transition-all duration-300 border border-white/30 flex-shrink-0"
                >
                  <FiRefreshCw className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Desktop Layout (original horizontal) */}
            <div className="hidden lg:flex lg:items-center lg:justify-between gap-4">
              <div className="flex items-center space-x-4">
                <div className="bg-white/20 backdrop-blur-sm p-3 rounded-xl border border-white/30 flex-shrink-0">
                  <FiPackage className="w-8 h-8 text-white" />
                </div>
                <div className="min-w-0">
                  <h1 className="text-3xl font-bold text-white drop-shadow-lg truncate">Equipment Browser</h1>
                  <p className="text-blue-100 mt-1 font-medium">เรียกดูอุปกรณ์ในระบบ</p>
                  <div className="flex items-center mt-2 space-x-4 text-sm flex-wrap gap-2">
                    <span className="bg-white/20 px-3 py-1 rounded-full border border-white/30 flex items-center flex-shrink-0">
                      <FiStar className="w-4 h-4 mr-1 text-yellow-300 flex-shrink-0" />
                      <span className="text-white font-semibold">สำหรับผู้ใช้งาน</span>
                    </span>
                    <span className="text-blue-100 font-medium flex-shrink-0">
                      พบ <span className="text-white font-bold">{filteredEquipment.length}</span> รายการ
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                {/* ปุ่มไปหน้ายืมคืน */}
                <button
                  onClick={() => navigate('/user/borrow')}
                  className="bg-green-500 hover:bg-green-600 px-4 py-3 rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 flex items-center gap-2 flex-shrink-0 whitespace-nowrap"
                >
                  <FiRepeat className="w-5 h-5 text-white" />
                  <span className="text-white font-medium">ยืม-คืน</span>
                </button>
                
                {/* ปุ่มไปหน้าเบิกจ่าย */}
                <button
                  onClick={() => navigate('/user/disbursement')}
                  className="bg-purple-500 hover:bg-purple-600 px-4 py-3 rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 flex items-center gap-2 flex-shrink-0 whitespace-nowrap"
                >
                  <FiShoppingBag className="w-5 h-5 text-white" />
                  <span className="text-white font-medium">เบิก-จ่าย</span>
                </button>

                <button
                  onClick={fetchEquipment}
                  className="bg-white/20 hover:bg-white/30 p-3 rounded-xl transition-all duration-300 backdrop-blur-sm border border-white/30 flex-shrink-0"
                >
                  <FiRefreshCw className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4 sm:mb-6 bg-white rounded-xl sm:rounded-2xl shadow-lg border border-gray-100 overflow-hidden">
            <div className="bg-gray-50 px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100">
              <h3 className="text-base sm:text-lg font-semibold text-gray-800 flex items-center">
                <FiFilter className="mr-2 w-4 h-4 sm:w-5 sm:h-5" />
                ค้นหาและกรองข้อมูล
              </h3>
            </div>
            <div className="p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-3 sm:mb-4">
                {/* Search */}
                <div className="lg:col-span-2">
                  <div className="relative">
                    <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                    <input
                      type="text"
                      placeholder="ค้นหาชื่อ, รุ่น, หรือประเภทอุปกรณ์..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 text-sm sm:text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                    />
                  </div>
                </div>
                
                {/* Status Filter */}
                <div>
                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="w-full py-2.5 sm:py-3 px-3 sm:px-4 text-sm sm:text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="all">🔄 ทั้งหมด</option>
                    <option value="Available">✅ พร้อมใช้งาน</option>
                    <option value="Borrowed">📦 ถูกยืม</option>
                    <option value="Repairing">🔧 อยู่ระหว่างซ่อมบำรุง</option>
                    <option value="Damaged">❌ ชำรุด</option>
                    <option value="Lost">🔍 สูญหาย</option>
                  </select>
                </div>
                
                {/* Usage Type Filter */}
                <div>
                  <select
                    value={usageTypeFilter}
                    onChange={(e) => setUsageTypeFilter(e.target.value)}
                    className="w-full py-2.5 sm:py-3 px-3 sm:px-4 text-sm sm:text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="all">📦 ทุกประเภทการใช้งาน</option>
                    <option value="Loan">🔄 ยืม-คืน</option>
                    <option value="Disbursement">📤 เบิก-จ่าย</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                {/* Type Filter */}
                <div>
                  <select
                    value={typeFilter}
                    onChange={(e) => setTypeFilter(e.target.value)}
                    className="w-full py-2.5 sm:py-3 px-3 sm:px-4 text-sm sm:text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="all">🏷️ ทุกประเภทอุปกรณ์</option>
                    {equipmentTypes.map(type => (
                      <option key={type.type_id} value={type.type_id}>
                        {type.usage_type === 'Loan' ? '🔄' : '📤'} {type.type_name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Sort */}
                <div className="flex gap-2">
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="flex-1 py-2.5 sm:py-3 px-3 sm:px-4 text-sm sm:text-base border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-300"
                  >
                    <option value="equipment_name">เรียงตามชื่อ</option>
                    <option value="credit">เรียงตามเครดิต</option>
                    <option value="status">เรียงตามสถานะ</option>
                    <option value="quantity">เรียงตามจำนวน</option>
                  </select>
                  <button
                    onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                    className="px-3 sm:px-4 py-2.5 sm:py-3 bg-gray-100 border border-gray-300 rounded-xl hover:bg-gray-200 transition-all duration-300 flex-shrink-0 text-lg"
                  >
                    {sortOrder === 'asc' ? '⬆️' : '⬇️'}
                  </button>
                </div>
              </div>
            </div>
          </div>


        {/* Equipment Display */}
        <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
          <div className="bg-gradient-to-r from-gray-50 to-gray-100 px-8 py-6 border-b border-gray-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="bg-blue-100 p-3 rounded-xl">
                  <FiPackage className="w-6 h-6 text-blue-600" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-gray-800">📦 รายการอุปกรณ์</h2>
                  <p className="text-gray-600 text-sm">อุปกรณ์ทั้งหมดในระบบ</p>
                </div>
              </div>
            </div>
          </div>

          <div className="p-4 sm:p-6 lg:p-8">
            {loading ? (
              <div className="py-20 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-blue-500 border-t-transparent"></div>
                <p className="mt-3 text-gray-600">กำลังโหลดข้อมูล...</p>
              </div>
            ) : currentEquipment.length === 0 ? (
              <div className="py-20 text-center">
                <FiPackage className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500 text-lg">ไม่พบอุปกรณ์ที่ค้นหา</p>
              </div>
            ) : (
              <>
                {viewMode === 'grid' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3 md:gap-4 lg:gap-6 items-stretch">
                    {currentEquipment.map((item) => {
                      const statusInfo = translateStatus(item.status);
                      const StatusIcon = statusInfo.icon;
                      const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
                      
                      return (
                        <div key={item.equipment_id} className="bg-white border border-gray-200 rounded-lg p-1.5 sm:p-2 md:p-4 lg:p-6 hover:shadow-lg transition-all duration-300 cursor-pointer transform hover:-translate-y-1 flex flex-col h-full"
                             onClick={() => viewEquipmentDetails(item)}>
                          {/* Image */}
                          <div className="aspect-square mb-1 sm:mb-2 md:mb-3 bg-gray-100 rounded-lg overflow-hidden">
                            {item.image_path ? (
                              <img 
                                src={`${API_URL}${item.image_path}`}
                                alt={item.equipment_name}
                                className="w-full h-full object-cover"
                                onError={(e) => {
                                  e.target.style.display = 'none';
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center">
                                <FiPackage className="w-12 h-12 text-gray-400" />
                              </div>
                            )}
                          </div>

                          {/* Equipment Info */}
                          <div className="space-y-0.5 sm:space-y-1 md:space-y-2 lg:space-y-3">
                            <h3 className="font-semibold text-gray-900 text-[10px] sm:text-xs md:text-sm lg:text-base line-clamp-1 sm:line-clamp-2" title={item.equipment_name}>{item.equipment_name}</h3>
                            <p className="text-[9px] sm:text-[10px] md:text-xs lg:text-sm text-gray-600 line-clamp-1 sm:line-clamp-2" title={`รุ่น: ${item.model}`}>รุ่น: {item.model}</p>
                            
                            {/* Type Badge with Usage Type */}
                            <div className="flex items-center gap-0.5 sm:gap-1 md:gap-2 flex-wrap">
                              <div className="flex items-center">
                                <FiTag className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 text-gray-400 mr-0.5" />
                                <span className={`text-[8px] sm:text-[9px] md:text-[10px] lg:text-xs px-1.5 sm:px-2 md:px-2 py-0.5 rounded-full truncate ${
                                  equipmentType?.usage_type === 'Loan' 
                                    ? 'bg-blue-100 text-blue-800' 
                                    : 'bg-green-100 text-green-800'
                                }`}>
                                  {equipmentType?.type_name}
                                </span>
                              </div>
                            </div>

                            {/* Status */}
                            <div className="flex items-center justify-between mb-auto">
                              <div className="flex items-center">
                                <StatusIcon className={`w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 mr-0.5 text-${statusInfo.color}-500`} />
                                <span className={`text-[8px] sm:text-[9px] md:text-xs lg:text-sm font-medium text-${statusInfo.color}-600 truncate`}>
                                  {statusInfo.text}
                                </span>
                              </div>
                            </div>

                            {/* Credit & Quantity */}
                            <div className="flex flex-col sm:flex-row justify-between gap-0.5 sm:gap-1 text-[8px] sm:text-[9px] md:text-xs lg:text-sm text-gray-600">
                              <span className="flex items-center whitespace-nowrap">
                                <FiCreditCard className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-4 md:h-4 mr-0.5 flex-shrink-0" />
                                <span className="font-medium text-indigo-600">{item.credit}</span>
                              </span>
                              <span className="truncate">จำนวน: <span className="font-medium">{item.actual_quantity || 0} {item.unit || 'ชิ้น'}</span></span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  // List View
                  <div className="space-y-4">
                    {currentEquipment.map((item) => {
                      const statusInfo = translateStatus(item.status);
                      const StatusIcon = statusInfo.icon;
                      const equipmentType = equipmentTypes.find(type => type.type_id === item.type_id);
                      
                      return (
                        <div key={item.equipment_id} className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg transition-all duration-300 cursor-pointer"
                             onClick={() => viewEquipmentDetails(item)}>
                          <div className="flex items-center space-x-6">
                            {/* Image */}
                            <div className="w-24 h-24 bg-gray-100 rounded-lg overflow-hidden flex-shrink-0">
                              {item.image_path ? (
                                <img 
                                  src={`${API_URL}${item.image_path}`}
                                  alt={item.equipment_name}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    e.target.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <FiPackage className="w-8 h-8 text-gray-400" />
                                </div>
                              )}
                            </div>

                            {/* Equipment Info */}
                            <div className="flex-1 grid grid-cols-1 md:grid-cols-4 gap-4">
                              <div>
                                <h3 className="font-semibold text-gray-900 text-lg">{item.equipment_name}</h3>
                                <p className="text-sm text-gray-600">รุ่น: {item.model}</p>
                              </div>

                              <div className="flex flex-col gap-2">
                                <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium w-fit ${
                                  equipmentType?.usage_type === 'Loan' 
                                    ? 'bg-blue-100 text-blue-800' 
                                    : 'bg-green-100 text-green-800'
                                }`}>
                                  <FiTag className="w-3 h-3 mr-1" />
                                  {equipmentType?.type_name}
                                </span>
                                {/* Usage Type Badge */}
                                {equipmentType?.usage_type && (
                                  <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium w-fit ${
                                    equipmentType.usage_type === 'Loan' 
                                      ? 'bg-indigo-100 text-indigo-700 border border-indigo-200' 
                                      : 'bg-purple-100 text-purple-700 border border-purple-200'
                                  }`}>
                                    {equipmentType.usage_type === 'Loan' ? (
                                      <>
                                        <FiRepeat className="w-3 h-3 mr-1" />
                                        ยืม-คืน
                                      </>
                                    ) : (
                                      <>
                                        <FiShoppingBag className="w-3 h-3 mr-1" />
                                        เบิก-จ่าย
                                      </>
                                    )}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center">
                                <StatusIcon className={`w-4 h-4 mr-2 text-${statusInfo.color}-500`} />
                                <span className={`text-sm font-medium text-${statusInfo.color}-600`}>
                                  {statusInfo.text}
                                </span>
                              </div>

                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-4 text-sm text-gray-600">
                                  <span className="flex items-center">
                                    <FiCreditCard className="w-4 h-4 mr-1" />
                                    <span className="font-medium text-indigo-600">{item.credit}</span>
                                  </span>
                                  <span>จำนวน: <span className="font-medium">{item.actual_quantity || 0} {item.unit || 'ชิ้น'}</span></span>
                                </div>
                                <button className="text-blue-500 hover:text-blue-700 transition-colors">
                                  <FiEye className="w-5 h-5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-center mt-6 sm:mt-8 gap-2">
                    <button
                      onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      ก่อนหน้า
                    </button>
                    <span className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-700 bg-gray-50 border border-gray-300 rounded-lg">
                      {currentPage} / {totalPages}
                    </span>
                    <button
                      onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage >= totalPages}
                      className="px-3 sm:px-4 py-2 text-xs sm:text-sm font-medium text-gray-500 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                    >
                      ถัดไป
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Equipment Detail Modal */}
      {isModalOpen && selectedEquipment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex items-center justify-center p-2 sm:p-3">
          <div className="bg-white rounded-lg sm:rounded-xl w-full max-w-[85vw] sm:max-w-xl md:max-w-2xl lg:max-w-3xl max-h-[80vh] overflow-y-auto shadow-2xl">
            <div className="p-2 sm:p-3 md:p-4 border-b border-gray-200 sticky top-0 bg-white z-10">
              <div className="flex justify-between items-center">
                <h3 className="text-sm sm:text-base md:text-lg font-bold text-gray-900">รายละเอียดอุปกรณ์</h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-gray-500 hover:text-gray-700 p-1 rounded-lg hover:bg-gray-100 transition-all duration-300 flex-shrink-0"
                >
                  <FiXCircle className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>
            <div className="p-2 sm:p-3 md:p-4">
              {/* Mobile: Horizontal Layout */}
              <div className="flex flex-row md:grid md:grid-cols-2 gap-2 sm:gap-3 md:gap-4">
                {/* Image */}
                <div className="w-24 h-24 sm:w-32 sm:h-32 md:w-auto md:aspect-square flex-shrink-0 bg-gray-100 rounded-lg overflow-hidden">
                  {selectedEquipment.image_path ? (
                    <img 
                      src={`${API_URL}${selectedEquipment.image_path}`}
                      alt={selectedEquipment.equipment_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <FiPackage className="w-8 h-8 md:w-24 md:h-24 text-gray-400" />
                    </div>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 space-y-2 sm:space-y-3 md:space-y-4">
                  <div>
                    <h4 className="text-base sm:text-lg md:text-xl font-bold text-gray-900 mb-0.5 sm:mb-1">{selectedEquipment.equipment_name}</h4>
                    <p className="text-xs sm:text-sm md:text-base text-gray-600">รุ่น: {selectedEquipment.model}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 sm:gap-3 md:gap-4">
                    <div className="space-y-2 sm:space-y-3">
                      <div>
                        <span className="text-xs sm:text-sm font-medium text-gray-500 block mb-1">ประเภท:</span>
                        <span className={`inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs sm:text-sm font-medium ${
                          equipmentTypes.find(type => type.type_id === selectedEquipment.type_id)?.usage_type === 'Loan' 
                            ? 'bg-blue-100 text-blue-800' 
                            : 'bg-green-100 text-green-800'
                        }`}>
                          <FiTag className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                          {selectedEquipment.type_name}
                        </span>
                      </div>

                      <div>
                        <span className="text-xs sm:text-sm font-medium text-gray-500 block mb-1">สถานะ:</span>
                        <div className="flex items-center">
                          {React.createElement(translateStatus(selectedEquipment.status).icon, {
                            className: `w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-${translateStatus(selectedEquipment.status).color}-500`
                          })}
                          <span className={`text-xs sm:text-sm font-medium text-${translateStatus(selectedEquipment.status).color}-600`}>
                            {translateStatus(selectedEquipment.status).text}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 sm:space-y-3">
                      <div>
                        <span className="text-xs sm:text-sm font-medium text-gray-500 block mb-1">เครดิต:</span>
                        <div className="flex items-center">
                          <FiCreditCard className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2 text-indigo-500" />
                          <span className="text-lg sm:text-xl font-bold text-indigo-600">{selectedEquipment.credit}</span>
                        </div>
                      </div>

                      <div>
                        <span className="text-xs sm:text-sm font-medium text-gray-500 block mb-1">จำนวน:</span>
                        <span className="text-base sm:text-lg font-medium text-gray-900">{selectedEquipment.actual_quantity || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-1.5 sm:gap-2 pt-2 sm:pt-3 border-t border-gray-200">
                    {selectedEquipment.status === 'Available' && (
                      <>
                        {equipmentTypes.find(type => type.type_id === selectedEquipment.type_id)?.usage_type === 'Loan' ? (
                          <button 
                            onClick={() => {
                              setIsModalOpen(false);
                              setTimeout(() => navigate('/user/borrow', { state: { selectedEquipment } }), 100);
                            }}
                            className="w-full sm:flex-1 bg-blue-600 text-white py-2 px-3 sm:px-4 rounded-lg hover:bg-blue-700 transition-all duration-300 flex items-center justify-center text-xs sm:text-sm"
                          >
                            <FiClock className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                            ขอยืมอุปกรณ์
                          </button>
                        ) : (
                          <button 
                            onClick={() => {
                              setIsModalOpen(false);
                              setTimeout(() => navigate('/user/disbursement', { state: { selectedEquipment } }), 100);
                            }}
                            className="w-full sm:flex-1 bg-green-600 text-white py-2 px-3 sm:px-4 rounded-lg hover:bg-green-700 transition-all duration-300 flex items-center justify-center text-xs sm:text-sm"
                          >
                            <FiPackage className="w-3 h-3 sm:w-4 sm:h-4 mr-1 sm:mr-2" />
                            ขอเบิกอุปกรณ์
                          </button>
                        )}
                      </>
                    )}
                    <button 
                      onClick={() => setIsModalOpen(false)}
                      className="w-full sm:w-auto px-3 sm:px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-all duration-300 text-xs sm:text-sm"
                    >
                      ปิด
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EquipmentBrowser;