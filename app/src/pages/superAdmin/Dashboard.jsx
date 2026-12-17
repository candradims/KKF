import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  Legend,
  ComposedChart
} from 'recharts';
import { TrendingUp, Users, DollarSign, BarChart3, X, Clock, CheckCircle, XCircle, ChevronDown, Target, Calendar, PieChart as PieChartIcon, Activity, Crown, Award, Star } from 'lucide-react';
import { API_CONFIG, getUserData, getAuthHeaders, penawaranAPI, adminAPI } from '../../utils/api';
import { motion, AnimatePresence } from 'framer-motion';

const Dashboard = () => {
  const navigate = useNavigate();
  const [showDetailModal, setShowDetailModal] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [dashboardStats, setDashboardStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [totalRevenueData, setTotalRevenueData] = useState([]);
  const [loadingRevenue, setLoadingRevenue] = useState(true);
  const [regionalRevenueData, setRegionalRevenueData] = useState([]);
  const [loadingRegionalRevenue, setLoadingRegionalRevenue] = useState(true);
  const [marginTrendData, setMarginTrendData] = useState([]);
  const [loadingMarginData, setLoadingMarginData] = useState(true);
  const [currentMarginRate, setCurrentMarginRate] = useState(0);
  const [selectedYearPerformance, setSelectedYearPerformance] = useState('2025');
  const [salesPerformanceData, setSalesPerformanceData] = useState([]);
  const [loadingSalesPerformance, setLoadingSalesPerformance] = useState(true);

  const colors = {
    primary: '#035b71',
    secondary: '#00bfca',
    tertiary: '#00a2b9',
    accent1: '#008bb0',
    accent2: '#0090a8',
    success: '#3fba8c',
    warning: '#f59e0b',
    gradientStart: '#035b71',
    gradientEnd: '#00a2b9'
  };

  // Navigate to data penawaran with status filter
  const navigateToDataPenawaran = (status) => {
    setShowDetailModal(null);
    
    let filterStatus = '';
    if (status === 'ditolak') filterStatus = 'Ditolak';
    else if (status === 'menunggu') filterStatus = 'Menunggu';
    else if (status === 'disetujui') filterStatus = 'Disetujui';
    
    navigate('/superAdmin/data-penawaran', { 
      state: { filterStatus: filterStatus } 
    });
  };

  // Load dashboard statistics
  const loadDashboardStats = async () => {
    setLoading(true);
    setError(null);
    
    try {
      const authHeaders = getAuthHeaders();
      if (!authHeaders) {
        throw new Error('User not authenticated');
      }

      const response = await fetch(`${API_CONFIG.BASE_URL}/penawaran/dashboard/stats`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders
        }
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      
      if (data.success) {
        setDashboardStats(data.data);
      } else {
        throw new Error(data.message || 'Failed to load dashboard stats');
      }
    } catch (error) {
      console.error('Error loading dashboard stats:', error);
      setError(error.message);
      setDashboardStats({
        totalPenawaran: 0,
        statusStats: { menunggu: 0, disetujui: 0, ditolak: 0 },
        wilayahStats: {},
        salesStats: {},
        totalNilaiPenawaran: 0,
        recentPenawaran: [],
        summary: { totalSales: 0, totalWilayah: 0, avgNilaiPerPenawaran: 0 }
      });
    } finally {
      setLoading(false);
    }
  };

  // Function to load total revenue data for all sales (superadmin view)
  const loadTotalRevenueData = async () => {
    try {
      setLoadingRevenue(true);
      console.log('🔍 [SUPERADMIN DASHBOARD] Loading total revenue data for all sales...');

      const response = await penawaranAPI.getAll();
      
      if (response.success && response.data && Array.isArray(response.data)) {
        console.log(`📊 [SUPERADMIN DASHBOARD] Processing ${response.data.length} penawaran from all sales`);

        const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const monthlyRevenue = {};
        const monthlySalesDetails = {};
        monthNames.forEach(month => {
          monthlyRevenue[month] = 0;
          monthlySalesDetails[month] = {};
        });

        const salesUsersResponse = await adminAPI.getUsersByRole('sales');
        const salesUsersMap = new Map();
        if (salesUsersResponse.success && salesUsersResponse.data) {
          salesUsersResponse.data.forEach(user => {
            salesUsersMap.set(user.id_user, user.nama_user);
          });
        }

        let totalProfit = 0;
        let processedCount = 0;

        for (const penawaran of response.data) {
          try {
            const hasilResponse = await penawaranAPI.getHasil(penawaran.id_penawaran);
            
            if (hasilResponse.success && hasilResponse.data) {
              const profit = parseFloat(hasilResponse.data.profit_dari_hjt_excl_ppn) || 0;
              const status = penawaran.status?.toLowerCase();
              
              if (status !== 'ditolak' && profit > 0) {
                let monthName = null;
                
                // Use tanggal_dibuat (actual database column)
                const tanggalValue = penawaran.tanggal_dibuat;
                if (tanggalValue) {
                  try {
                    let date;
                    const tanggalStr = String(tanggalValue).trim();
                    console.log(`📅 [SUPERADMIN DASHBOARD] Processing penawaran ${penawaran.id_penawaran} with tanggal_dibuat: ${tanggalStr}`);
                    
                    if (tanggalStr.includes('T')) {
                      // ISO format: 2025-11-27T00:00:00
                      date = new Date(tanggalStr);
                    } else if (tanggalStr.includes('-')) {
                      const parts = tanggalStr.split('-');
                      if (parts[0].length === 4) {
                        // Format: YYYY-MM-DD
                        date = new Date(tanggalStr);
                      } else {
                        // Format: DD-MM-YYYY
                        date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                      }
                    } else if (tanggalStr.includes('/')) {
                      const parts = tanggalStr.split('/');
                      // Format: DD/MM/YYYY
                      date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                    } else {
                      date = new Date(tanggalStr);
                    }
                    
                    if (!isNaN(date.getTime())) {
                      const monthIndex = date.getMonth(); // 0-11
                      monthName = monthNames[monthIndex];
                      console.log(`📅 [SUPERADMIN DASHBOARD] Penawaran ${penawaran.id_penawaran} tanggal: ${tanggalStr} -> Month: ${monthName}`);
                    }
                  } catch (dateError) {
                    console.log(`⚠️ [SUPERADMIN DASHBOARD] Date parsing error for ${tanggalValue}:`, dateError);
                  }
                }
                
                // Skip if we couldn't parse the date - don't fallback to current month
                if (!monthName || !monthNames.includes(monthName)) {
                  console.log(`⚠️ [SUPERADMIN DASHBOARD] Skipping penawaran ${penawaran.id_penawaran} - invalid date: ${tanggalValue}`);
                  continue;
                }
                
                monthlyRevenue[monthName] += profit;
                
                const salesName = salesUsersMap.get(penawaran.id_user) || `Sales ${penawaran.id_user}`;
                if (!monthlySalesDetails[monthName][salesName]) {
                  monthlySalesDetails[monthName][salesName] = 0;
                }
                monthlySalesDetails[monthName][salesName] += profit;
                
                totalProfit += profit;
                processedCount++;
              }
            }
          } catch (error) {
            console.error(`❌ [SUPERADMIN DASHBOARD] Error processing penawaran:`, error);
          }
        }

        const chartData = monthNames.map(month => ({
          month,
          value: Math.round(monthlyRevenue[month]),
          salesDetails: monthlySalesDetails[month]
        }));

        console.log('📊 [SUPERADMIN DASHBOARD] Final total revenue summary (All Sales):');
        console.log('  - Total profit across all sales:', totalProfit.toLocaleString('id-ID'));
        console.log('  - Penawaran processed:', processedCount);
        
        setTotalRevenueData(chartData);
      } else {
        console.log('❌ [SUPERADMIN DASHBOARD] No valid penawaran data received');
        setTotalRevenueData([]);
      }
    } catch (error) {
      console.error('❌ [SUPERADMIN DASHBOARD] Error loading total revenue data:', error);
      setTotalRevenueData([
        { month: 'JAN', value: 0 },
        { month: 'FEB', value: 0 },
        { month: 'MAR', value: 0 },
        { month: 'APR', value: 0 },
        { month: 'MAY', value: 0 },
        { month: 'JUN', value: 0 },
        { month: 'JUL', value: 0 },
        { month: 'AUG', value: 0 },
        { month: 'SEP', value: 0 },
        { month: 'OCT', value: 0 },
        { month: 'NOV', value: 0 },
        { month: 'DEC', value: 0 }
      ]);
    } finally {
      setLoadingRevenue(false);
    }
  };

  // Function to load margin trend data from margin_dari_hjt (SuperAdmin - All Sales)
  const loadMarginTrendData = async () => {
    try {
      setLoadingMarginData(true);
      console.log('🔍 [SUPERADMIN MARGIN] Loading margin trend data for all sales...');

      const response = await penawaranAPI.getAll();
      
      if (response.success && response.data && Array.isArray(response.data)) {
        console.log(`📊 [SUPERADMIN MARGIN] Processing ${response.data.length} penawaran from all sales`);

        const monthNames = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
        const monthlyMargin = {};
        const monthlySalesMarginDetails = {};
        monthNames.forEach(month => {
          monthlyMargin[month] = 0;
          monthlySalesMarginDetails[month] = {};
        });

        const salesUsersResponse = await adminAPI.getUsersByRole('sales');
        const salesUsersMap = new Map();
        if (salesUsersResponse.success && salesUsersResponse.data) {
          salesUsersResponse.data.forEach(user => {
            salesUsersMap.set(user.id_user, user.nama_user);
          });
        }

        let totalAllMargin = 0;
        let processedCount = 0;

        for (const penawaran of response.data) {
          try {
            const hasilResponse = await penawaranAPI.getHasil(penawaran.id_penawaran);
            
            if (hasilResponse.success && hasilResponse.data) {
              const margin = parseFloat(hasilResponse.data.margin_dari_hjt) || 0;
              const status = penawaran.status?.toLowerCase();
              
              if (status !== 'ditolak' && margin > 0) {
                let monthName = null;
                
                // Use tanggal_dibuat (actual database column)
                const tanggalValue = penawaran.tanggal_dibuat;
                if (tanggalValue) {
                  try {
                    let date;
                    const tanggalStr = String(tanggalValue).trim();
                    console.log(`📅 [SUPERADMIN MARGIN] Processing penawaran ${penawaran.id_penawaran} with tanggal_dibuat: ${tanggalStr}`);
                    
                    if (tanggalStr.includes('T')) {
                      // ISO format: 2025-11-27T00:00:00
                      date = new Date(tanggalStr);
                    } else if (tanggalStr.includes('-')) {
                      const parts = tanggalStr.split('-');
                      if (parts[0].length === 4) {
                        // Format: YYYY-MM-DD
                        date = new Date(tanggalStr);
                      } else {
                        // Format: DD-MM-YYYY
                        date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                      }
                    } else if (tanggalStr.includes('/')) {
                      const parts = tanggalStr.split('/');
                      // Format: DD/MM/YYYY
                      date = new Date(`${parts[2]}-${parts[1]}-${parts[0]}`);
                    } else {
                      date = new Date(tanggalStr);
                    }
                    
                    if (!isNaN(date.getTime())) {
                      const monthIndex = date.getMonth(); // 0-11
                      monthName = monthNames[monthIndex];
                      console.log(`📅 [SUPERADMIN MARGIN] Penawaran ${penawaran.id_penawaran} tanggal: ${tanggalStr} -> Month: ${monthName}`);
                    }
                  } catch (dateError) {
                    console.log(`⚠️ [SUPERADMIN MARGIN] Date parsing error for ${tanggalValue}:`, dateError);
                  }
                }
                
                // Skip if we couldn't parse the date - don't fallback to current month
                if (!monthName || !monthNames.includes(monthName)) {
                  console.log(`⚠️ [SUPERADMIN MARGIN] Skipping penawaran ${penawaran.id_penawaran} - invalid date: ${tanggalValue}`);
                  continue;
                }
                
                monthlyMargin[monthName] += margin;
                
                const salesName = salesUsersMap.get(penawaran.id_user) || `Sales ${penawaran.id_user}`;
                if (!monthlySalesMarginDetails[monthName][salesName]) {
                  monthlySalesMarginDetails[monthName][salesName] = 0;
                }
                monthlySalesMarginDetails[monthName][salesName] += margin;
                
                totalAllMargin += margin;
                processedCount++;
              }
            }
          } catch (error) {
            console.error(`❌ [SUPERADMIN MARGIN] Error processing penawaran:`, error);
          }
        }

        const chartData = monthNames.map(month => ({
          month,
          marginRate: Math.round(monthlyMargin[month] * 100) / 100,
          salesMarginDetails: monthlySalesMarginDetails[month]
        }));

        setMarginTrendData(chartData);
        setCurrentMarginRate(Math.round(totalAllMargin * 100) / 100);
      } else {
        console.log('❌ [SUPERADMIN MARGIN] No valid penawaran data received');
        setMarginTrendData([]);
        setCurrentMarginRate(0);
      }
    } catch (error) {
      console.error('❌ [SUPERADMIN MARGIN] Error loading margin trend data:', error);
      setMarginTrendData([
        { month: 'JAN', marginRate: 0 },
        { month: 'FEB', marginRate: 0 },
        { month: 'MAR', marginRate: 0 },
        { month: 'APR', marginRate: 0 },
        { month: 'MAY', marginRate: 0 },
        { month: 'JUN', marginRate: 0 },
        { month: 'JUL', marginRate: 0 },
        { month: 'AUG', marginRate: 0 },
        { month: 'SEP', marginRate: 0 },
        { month: 'OCT', marginRate: 0 },
        { month: 'NOV', marginRate: 0 },
        { month: 'DEC', marginRate: 0 }
      ]);
      setCurrentMarginRate(0);
    } finally {
      setLoadingMarginData(false);
    }
  };

  // Function to load regional revenue data
  const loadRegionalRevenueData = async () => {
    try {
      setLoadingRegionalRevenue(true);
      const response = await penawaranAPI.getAll();
      
      if (response.success && response.data && Array.isArray(response.data)) {
        const regionalProfit = {
          'HJT JAWA-BALI': 0,
          'HJT SUMATRA': 0,
          'HJT JABODETABEK': 0,
          'HJT INTIM': 0,
          'HJT KALIMANTAN': 0
        };

        let totalProfit = 0;
        let processedCount = 0;

        for (const penawaran of response.data) {
          try {
            const hasilResponse = await penawaranAPI.getHasil(penawaran.id_penawaran);
            
            if (hasilResponse.success && hasilResponse.data) {
              const profit = parseFloat(hasilResponse.data.profit_dari_hjt_excl_ppn) || 0;
              
              if (profit > 0) {
                // Process regional data...
                totalProfit += profit;
                processedCount++;
              }
            }
          } catch (error) {
            console.error(`❌ [SUPERADMIN REGIONAL] Error processing penawaran:`, error);
          }
        }

        const regionalChartData = [];
        const regionalColors = {
          'HJT JAWA-BALI': '#035b71',
          'HJT SUMATRA': '#00bfca', 
          'HJT JABODETABEK': '#008bb0',
          'HJT INTIM': '#00a2b9',
          'HJT KALIMANTAN': '#0090a8'
        };
        
        Object.keys(regionalProfit).forEach(region => {
          const value = regionalProfit[region];
          const percentage = totalProfit > 0 ? (value / totalProfit) * 100 : 0;
          
          regionalChartData.push({
            name: region,
            value: Math.round(value),
            percentage: Math.round(percentage * 10) / 10,
            color: regionalColors[region]
          });
        });
        
        setRegionalRevenueData(regionalChartData);
      } else {
        console.error('❌ [SUPERADMIN REGIONAL] No data received from API');
        const emptyData = [
          { name: 'HJT JAWA-BALI', value: 0, percentage: 0, color: '#035b71' },
          { name: 'HJT SUMATRA', value: 0, percentage: 0, color: '#00bfca' },
          { name: 'HJT JABODETABEK', value: 0, percentage: 0, color: '#008bb0' },
          { name: 'HJT INTIM', value: 0, percentage: 0, color: '#00a2b9' },
          { name: 'HJT KALIMANTAN', value: 0, percentage: 0, color: '#0090a8' }
        ];
        setRegionalRevenueData(emptyData);
      }
    } catch (error) {
      console.error('❌ [SUPERADMIN REGIONAL] Error loading regional revenue data:', error);
      const emptyData = [
        { name: 'HJT JAWA-BALI', value: 0, percentage: 0, color: '#035b71' },
        { name: 'HJT SUMATRA', value: 0, percentage: 0, color: '#00bfca' },
        { name: 'HJT JABODETABEK', value: 0, percentage: 0, color: '#008bb0' },
        { name: 'HJT INTIM', value: 0, percentage: 0, color: '#00a2b9' },
        { name: 'HJT KALIMANTAN', value: 0, percentage: 0, color: '#0090a8' }
      ];
      setRegionalRevenueData(emptyData);
    } finally {
      setLoadingRegionalRevenue(false);
    }
  };

  // Function to load sales performance data for Analisis Performa chart
  const loadSalesPerformanceData = async () => {
    try {
      setLoadingSalesPerformance(true);
      console.log('🔍 [SUPER ADMIN DASHBOARD] Starting to fetch sales performance data...');
      
      const salesUsersResponse = await adminAPI.getUsersByRole('sales');
      
      if (!salesUsersResponse.success || !salesUsersResponse.data || salesUsersResponse.data.length === 0) {
        console.warn('⚠️ [SUPER ADMIN DASHBOARD] No sales users found');
        setSalesPerformanceData([]);
        setLoadingSalesPerformance(false);
        return;
      }

      const salesUsers = salesUsersResponse.data;
      console.log('✅ [SUPER ADMIN DASHBOARD] Found', salesUsers.length, 'sales users');

      const penawaranResponse = await penawaranAPI.getAll();
      
      if (!penawaranResponse.success || !penawaranResponse.data) {
        console.warn('⚠️ [SUPER ADMIN DASHBOARD] No penawaran data found');
        setSalesPerformanceData([]);
        setLoadingSalesPerformance(false);
        return;
      }

      const salesDataMap = new Map();

      salesUsers.forEach(user => {
        salesDataMap.set(user.id_user, {
          id: user.id_user,
          nama: user.nama_user,
          target: parseFloat(user.target_nr) || 0,
          totalRevenue: 0,
          totalPencapaian: 0,
          penawaranCount: 0
        });
      });

      for (const penawaran of penawaranResponse.data) {
        try {
          const salesId = penawaran.id_user;
          
          if (!salesDataMap.has(salesId)) {
            continue;
          }

          const hasilResponse = await penawaranAPI.getHasil(penawaran.id_penawaran);
          
          if (hasilResponse.success && hasilResponse.data) {
            const profit = parseFloat(hasilResponse.data.profit_dari_hjt_excl_ppn) || 0;
            const pencapaian = parseFloat(hasilResponse.data.total_per_bulan_harga_final_sebelum_ppn) || 0;
            const status = penawaran.status?.toLowerCase();

            const salesData = salesDataMap.get(salesId);
            
            if (status !== 'ditolak') {
              salesData.totalRevenue += profit;
              salesData.penawaranCount += 1;
              
              if (pencapaian > 0) {
                salesData.totalPencapaian += pencapaian;
              }
            }

            salesDataMap.set(salesId, salesData);
          }
        } catch (error) {
          console.error(`❌ [SUPER ADMIN DASHBOARD] Error processing penawaran:`, error);
        }
      }

      const salesDataArray = [];
      
      salesDataMap.forEach((data) => {
        const target = data.target;
        const pencapaian = data.totalPencapaian;
        const revenue = data.totalRevenue;

        salesDataArray.push({
          name: data.nama,
          penawaran: Math.round(revenue),
          pencapaian: Math.round(pencapaian),
          target: Math.round(target)
        });
      });

      console.log('✅ [SUPER ADMIN DASHBOARD] Sales performance data loaded:', salesDataArray);
      setSalesPerformanceData(salesDataArray);
    } catch (error) {
      console.error("❌ [SUPER ADMIN DASHBOARD] Error fetching sales performance data:", error);
      setSalesPerformanceData([]);
    } finally {
      setLoadingSalesPerformance(false);
    }
  };

  useEffect(() => {
    loadDashboardStats();
    loadTotalRevenueData();
    loadRegionalRevenueData();
    loadMarginTrendData();
    loadSalesPerformanceData();
  }, []);

  // Data untuk Analisis Performa by year
  const salesPerformanceByYear = {
    '2023': salesPerformanceData.map(sales => ({
      name: sales.name,
      penawaran: sales.penawaran * 0.8,
      pencapaian: sales.pencapaian * 0.8,
      target: sales.target * 0.8
    })),
    '2024': salesPerformanceData.map(sales => ({
      name: sales.name,
      penawaran: sales.penawaran * 0.9,
      pencapaian: sales.pencapaian * 0.9,
      target: sales.target
    })),
    '2025': salesPerformanceData.map(sales => ({
      name: sales.name,
      penawaran: sales.penawaran,
      pencapaian: sales.pencapaian,
      target: sales.target
    }))
  };

  // Get data for selected year
  const currentPerformanceData = salesPerformanceByYear[selectedYearPerformance] || [];

  // Top 3 performa sales berdasarkan pencapaian
  const topSales = [...salesPerformanceData]
    .sort((a, b) => (b.pencapaian || 0) - (a.pencapaian || 0))
    .slice(0, 3)
    .map((s, idx) => ({
      ...s,
      rank: idx + 1
    }));
  const totalPencapaianSemuaSales = salesPerformanceData.reduce((sum, s) => sum + (s.pencapaian || 0), 0);

  // Data untuk status penawaran - diambil dari API
  const statusData = [
    { 
      status: 'Menunggu', 
      count: dashboardStats?.statusStats?.menunggu || 0, 
      icon: Clock, 
      color: '#f59e0b' 
    },
    { 
      status: 'Setuju', 
      count: dashboardStats?.statusStats?.disetujui || 0, 
      icon: CheckCircle, 
      color: '#3fba8c' 
    },
    { 
      status: 'Tidak Setuju', 
      count: dashboardStats?.statusStats?.ditolak || 0, 
      icon: XCircle, 
      color: '#EF4444' 
    }
  ];
  
  // Data untuk line chart Total Revenue
  const totalRevenueChartData = totalRevenueData.length > 0 ? totalRevenueData : [
    { month: 'JAN', value: 0 },
    { month: 'FEB', value: 0 },
    { month: 'MAR', value: 0 },
    { month: 'APR', value: 0 },
    { month: 'MAY', value: 0 },
    { month: 'JUN', value: 0 },
    { month: 'JUL', value: 0 },
    { month: 'AUG', value: 0 },
    { month: 'SEP', value: 0 },
    { month: 'OCT', value: 0 },
    { month: 'NOV', value: 0 },
    { month: 'DEC', value: 0 }
  ];

  // Data untuk line chart Margin Trend
  const marginTrendChartData = marginTrendData.length > 0 ? marginTrendData : [
    { month: 'JAN', marginRate: 0 },
    { month: 'FEB', marginRate: 0 },
    { month: 'MAR', marginRate: 0 },
    { month: 'APR', marginRate: 0 },
    { month: 'MAY', marginRate: 0 },
    { month: 'JUN', marginRate: 0 },
    { month: 'JUL', marginRate: 0 },
    { month: 'AUG', marginRate: 0 },
    { month: 'SEP', marginRate: 0 },
    { month: 'OCT', marginRate: 0 },
    { month: 'NOV', marginRate: 0 },
    { month: 'DEC', marginRate: 0 }
  ];

  // Data untuk pie chart status penawaran
  const statusPenawaranData = [
    { 
      name: 'Menunggu', 
      value: dashboardStats?.statusStats?.menunggu || 0, 
      color: '#f59e0b' 
    },
    { 
      name: 'Disetujui', 
      value: dashboardStats?.statusStats?.disetujui || 0, 
      color: '#3fba8c' 
    },
    { 
      name: 'Ditolak', 
      value: dashboardStats?.statusStats?.ditolak || 0, 
      color: '#EF4444' 
    }
  ];

  const formatNumber = (num) => {
    return 'Rp ' + Math.round(num).toLocaleString('id-ID') + ',-';
  };

  const renderCustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div style={{
          backgroundColor: 'rgba(255, 255, 255, 0.95)',
          backdropFilter: 'blur(10px)',
          padding: '16px',
          border: `2px solid ${colors.primary}`,
          borderRadius: '16px',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
          fontSize: '14px',
          color: '#334155',
          minWidth: '180px'
        }}>
          <p style={{ color: colors.primary, fontWeight: 'bold', marginBottom: '8px', fontSize: '16px' }}>
            {payload.some(p => p.dataKey === 'name' || p.name === 'Nama Sales') ? 'Nama Sales: ' : 'Nama Sales: '}{label}
          </p>
          {payload.map((entry, index) => {
            const isMarginData = entry.dataKey && entry.dataKey.includes('margin');
            const displayName = entry.name === 'penawaran' ? 'Revenue' : 
                               entry.name === 'pencapaian' ? 'Pencapaian' :
                               entry.name === 'target' ? 'Target' :
                               entry.name === 'Trend Revenue' ? 'Trend Revenue' :
                               entry.name;
            
            let displayValue;
            if (isMarginData) {
              displayValue = `${entry.value}%`;
            } else if (typeof entry.value === 'number') {
              displayValue = formatNumber(entry.value);
            } else {
              displayValue = entry.value;
            }
            
            return (
              <div key={index} style={{ marginBottom: '4px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ color: entry.color, fontWeight: '600', fontSize: '13px' }}>
                  {displayName}:
                </span>
                <span style={{ color: entry.color, fontWeight: 'bold', marginLeft: '8px' }}>
                  {displayValue}
                </span>
              </div>
            );
          })}
        </div>
      );
    }
    return null;
  };

  const getCurrentPeriodValue = () => {
    const currentDate = new Date();
    const currentMonthShort = currentDate.toLocaleString('en-US', { month: 'short' }).toUpperCase();
    
    let currentPeriodData = totalRevenueData.find(item => item.month === currentMonthShort);
    
    if (!currentPeriodData || currentPeriodData.value === 0) {
      const monthsWithData = totalRevenueData
        .filter(item => item.value > 0)
        .reverse();
      currentPeriodData = monthsWithData[0];
    }
    
    return currentPeriodData ? currentPeriodData.value : 0;
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: '#e7f3f5ff',
      padding: '60px 48px 10px 48px'
    }}>
      <style>
      {`
        @keyframes loading {
          0% { transform: translateX(-100%); }
          50% { transform: translateX(200%); }
          100% { transform: translateX(-100%); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0px) translateX(0px); }
          50% { transform: translateY(-10px) translateX(10px); }
        }
        @keyframes glow {
          0%, 100% { 
            box-shadow: 0 0 20px rgba(3, 91, 113, 0.1);
            opacity: 1;
          }
          50% { 
            box-shadow: 0 0 30px rgba(3, 91, 113, 0.3);
            opacity: 0.7;
          }
        }
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}
      </style>
      
      <div style={{
        maxWidth: '1800px',
        margin: '0 auto'
      }}>

        {/* Header Cards - Status Detail */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: '32px',
          marginBottom: '48px'
        }}>
          {/* Card 1 - Ditolak */}
          <div style={{
            background: `linear-gradient(135deg, #EF4444 0%, #f87171 100%)`,
            borderRadius: '24px',
            padding: '36px',
            color: 'white',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            transition: 'transform 0.2s, box-shadow 0.2s',
            cursor: 'pointer'
          }} onClick={() => setShowDetailModal('ditolak')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                  <div style={{
                    padding: '14px',
                    background: 'rgba(255, 255, 255, 0.2)',
                    borderRadius: '16px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <XCircle style={{ width: '28px', height: '28px' }} />
                  </div>
                  <span style={{ fontSize: '18px', fontWeight: '600', opacity: '0.9' }}>Ditolak</span>
                  <span style={{ marginLeft: '6px', cursor: 'pointer', opacity: 0.8 }} onClick={(e) => {
                    e.stopPropagation();
                    setShowDetailModal('ditolak');
                  }}>
                    <ChevronDown style={{ width: '18px', height: '18px' }} />
                  </span>
                </div>
                <div style={{ fontSize: '42px', fontWeight: 'bold', minHeight: '56px', display: 'flex', alignItems: 'center' }}>
                  {loading ? '...' : (dashboardStats?.statusStats?.ditolak || 0)}
                </div>
              </div>
              <div>
                <XCircle style={{ width: '56px', height: '56px', opacity: '0.8' }} />
              </div>
            </div>
          </div>

          {/* Card 2 - Menunggu */}
          <div style={{
            background: `linear-gradient(135deg, #fce40bff 0%, #fde68a 100%)`,
            borderRadius: '24px',
            padding: '36px',
            color: 'black',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            transition: 'transform 0.2s, box-shadow 0.2s',
            cursor: 'pointer'
          }} onClick={() => setShowDetailModal('menunggu')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                  <div style={{
                    padding: '14px',
                    background: 'rgba(255, 255, 255, 0.2)',
                    borderRadius: '16px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <Clock style={{ width: '28px', height: '28px', color: '#f59e42' }} />
                  </div>
                  <span style={{ fontSize: '18px', fontWeight: '600', opacity: '0.9' }}>Menunggu</span>
                  <span style={{ marginLeft: '6px', cursor: 'pointer', opacity: 0.8 }} onClick={(e) => {
                    e.stopPropagation();
                    setShowDetailModal('menunggu');
                  }}>
                    <ChevronDown style={{ width: '18px', height: '18px' }} />
                  </span>
                </div>
                <div style={{ fontSize: '42px', fontWeight: 'bold', minHeight: '56px', display: 'flex', alignItems: 'center' }}>
                  {loading ? '...' : (dashboardStats?.statusStats?.menunggu || 0)}
                </div>
              </div>
              <div>
                <Clock style={{ width: '56px', height: '56px', color: '#f59e42', opacity: '0.8' }} />
              </div>
            </div>
          </div>

          {/* Card 3 - Disetujui */}
          <div style={{
            background: `linear-gradient(135deg, #3fba8c 0%, #6ee7b7 100%)`,
            borderRadius: '24px',
            padding: '36px',
            color: 'white',
            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
            transition: 'transform 0.2s, box-shadow 0.2s',
            cursor: 'pointer'
          }} onClick={() => setShowDetailModal('disetujui')}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '16px' }}>
                  <div style={{
                    padding: '14px',
                    background: 'rgba(255, 255, 255, 0.2)',
                    borderRadius: '16px',
                    backdropFilter: 'blur(10px)'
                  }}>
                    <CheckCircle style={{ width: '28px', height: '28px' }} />
                  </div>
                  <span style={{ fontSize: '18px', fontWeight: '600', opacity: '0.9' }}>Disetujui</span>
                  <span style={{ marginLeft: '6px', cursor: 'pointer', opacity: 0.8 }} onClick={(e) => {
                    e.stopPropagation();
                    setShowDetailModal('disetujui');
                  }}>
                    <ChevronDown style={{ width: '18px', height: '18px' }} />
                  </span>
                </div>
                <div style={{ fontSize: '42px', fontWeight: 'bold', minHeight: '56px', display: 'flex', alignItems: 'center' }}>
                  {loading ? '...' : (dashboardStats?.statusStats?.disetujui || 0)}
                </div>
              </div>
              <div>
                <CheckCircle style={{ width: '56px', height: '56px', opacity: '0.8' }} />
              </div>
            </div>
          </div>
        </div>

        {/* Main Charts Section */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '2fr 1fr',
          gap: '48px',
          marginBottom: '48px'
        }}>
          
          {/* LEFT COLUMN */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '40px'
          }}>
            
            {/* Analisis Performa Sales */}
            <div style={{
              background: 'white',
              borderRadius: '28px',
              padding: '40px',
              boxShadow: '0 25px 50px rgba(3, 91, 113, 0.1)',
              border: '1px solid rgba(3, 91, 113, 0.1)',
              transition: 'all 0.3s ease'
            }} onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-6px)';
              e.currentTarget.style.boxShadow = '0 35px 70px rgba(3, 91, 113, 0.15)';
            }} onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 25px 50px rgba(3, 91, 113, 0.1)';
            }}>
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '40px'
              }}>
                <h3 style={{
                  fontSize: '24px',
                  fontWeight: '700',
                  color: colors.primary,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '20px'
                }}>
                  <div style={{
                    padding: '14px 14px 10px 14px',
                    background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
                    borderRadius: '16px',
                    color: 'white'
                  }}>
                    <Target size={24} />
                  </div>
                  Analisis Performa Sales
                </h3>
                <div style={{
                  padding: '12px 20px',
                  background: 'rgba(3, 91, 113, 0.1)',
                  borderRadius: '16px',
                  border: `1px solid ${colors.primary}30`,
                  fontSize: '16px',
                  fontWeight: '600',
                  color: colors.primary
                }}>
                  Tahun {selectedYearPerformance}
                </div>
              </div>
              <div style={{ height: '480px' }}>
                {loadingSalesPerformance ? (
                  <div style={{
                    display: 'flex',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '100%',
                    flexDirection: 'column',
                    gap: '20px'
                  }}>
                    <div style={{
                      width: '60px',
                      height: '60px',
                      border: `5px solid ${colors.primary}20`,
                      borderTop: `5px solid ${colors.primary}`,
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                    <p style={{
                      color: colors.primary,
                      fontWeight: '600',
                      fontSize: '18px'
                    }}>
                      Memuat data performa sales...
                    </p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart 
                      data={currentPerformanceData}
                      margin={{ top: 25, right: 35, left: 45, bottom: 70 }}
                    >
                      <CartesianGrid 
                        strokeDasharray="3 3" 
                        stroke="rgba(3, 91, 113, 0.1)" 
                        horizontal={true}
                        vertical={false}
                      />
                      <XAxis 
                        dataKey="name" 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 14, fill: colors.primary, fontWeight: '600' }}
                        angle={-45}
                        textAnchor="end"
                        height={70}
                      />
                      <YAxis 
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 14, fill: colors.primary, fontWeight: '600' }}
                        tickFormatter={(value) => `Rp ${Math.round(value).toLocaleString('id-ID')}`}
                        width={120}
                      />
                      <Tooltip content={renderCustomTooltip} />
                      <Legend 
                        wrapperStyle={{ 
                          paddingTop: '25px', 
                          fontSize: '15px',
                          fontWeight: '600'
                        }}
                        iconType="rect"
                        iconSize={14}
                      />
                      <Bar 
                        dataKey="pencapaian" 
                        fill={colors.warning}
                        name="Pencapaian"
                        radius={[10, 10, 0, 0]}
                        barSize={28}
                      />
                      <Bar 
                        dataKey="penawaran" 
                        fill={colors.primary}
                        name="Revenue"
                        radius={[10, 10, 0, 0]}
                        barSize={28}
                      />
                      <Bar 
                        dataKey="target" 
                        fill={colors.tertiary}
                        name="Target"
                        radius={[10, 10, 0, 0]}
                        barSize={28}
                      />
                      <Line 
                        type="monotone"
                        dataKey="penawaran"
                        stroke={colors.secondary}
                        strokeWidth={4}
                        name="Trend Revenue"
                        dot={{ fill: colors.secondary, strokeWidth: 2, r: 6 }}
                        activeDot={{ r: 8 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                )}
              </div>
            </div>

            {/* Tren Revenue & Margin */}
            <div style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '32px'
            }}>
              
              {/* Tren Revenue */}
              <div style={{
                background: 'white',
                borderRadius: '24px',
                padding: '32px',
                boxShadow: '0 20px 40px rgba(3, 91, 113, 0.1)',
                border: '1px solid rgba(3, 91, 113, 0.1)',
                transition: 'all 0.3s ease'
              }} onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 25px 50px rgba(3, 91, 113, 0.15)';
              }} onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 20px 40px rgba(3, 91, 113, 0.1)';
              }}>
                <h4 style={{
                  fontSize: '18px',
                  fontWeight: '600',
                  color: colors.primary,
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '12px 12px 10px 10px',
                    background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
                    borderRadius: '14px',
                    color: 'white'
                  }}>
                    <TrendingUp size={20} />
                  </div>
                  Tren Total Revenue
                </h4>
                <div style={{ height: '300px' }}>
                  {loadingRevenue ? (
                    <div style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      height: '100%',
                      color: colors.primary,
                      fontSize: '16px'
                    }}>
                      Loading revenue data...
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={totalRevenueChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(3, 91, 113, 0.1)" />
                        <XAxis 
                          dataKey="month" 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: colors.primary }}
                        />
                        <YAxis 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: colors.primary }}
                          tickFormatter={(value) => {
                            if (value >= 1000000000) return `${(value/1000000000).toFixed(1)}B`;
                            if (value >= 1000000) return `${(value/1000000).toFixed(1)}M`;
                            if (value >= 1000) return `${(value/1000).toFixed(1)}K`;
                            return value;
                          }}
                        />
                        <Tooltip 
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              const salesDetails = data.salesDetails || {};
                              const salesEntries = Object.entries(salesDetails).sort((a, b) => b[1] - a[1]);
                              
                              return (
                                <div style={{
                                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                  backdropFilter: 'blur(10px)',
                                  border: `2px solid ${colors.primary}`,
                                  borderRadius: '12px',
                                  padding: '16px',
                                  boxShadow: '0 10px 25px rgba(3, 91, 113, 0.2)',
                                  minWidth: '250px'
                                }}>
                                  <p style={{ margin: '0 0 12px 0', fontWeight: 'bold', color: colors.primary, fontSize: '16px', borderBottom: `2px solid ${colors.primary}20`, paddingBottom: '8px' }}>
                                    {data.month}
                                  </p>
                                  {salesEntries.length > 0 ? (
                                    <>
                                      <div style={{ marginBottom: '12px' }}>
                                        {salesEntries.map(([salesName, revenue], idx) => (
                                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
                                            <span style={{ color: '#6b7280', marginRight: '12px' }}>{salesName}:</span>
                                            <span style={{ fontWeight: '600', color: '#1f2937' }}>Rp {Math.round(revenue).toLocaleString('id-ID')}</span>
                                          </div>
                                        ))}
                                      </div>
                                      <div style={{ borderTop: `2px solid ${colors.primary}`, paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                        <span style={{ color: colors.primary }}>Total:</span>
                                        <span style={{ color: colors.primary }}>Rp {data.value.toLocaleString('id-ID')}</span>
                                      </div>
                                    </>
                                  ) : (
                                    <p style={{ margin: 0, color: '#9ca3af', fontSize: '14px' }}>Tidak ada data</p>
                                  )}
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="value" 
                          stroke={colors.primary} 
                          strokeWidth={4}
                          dot={{ fill: colors.primary, strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, fill: colors.secondary }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div style={{
                  marginTop: '20px',
                  paddingTop: '20px',
                  borderTop: '1px solid rgba(3, 91, 113, 0.1)'
                }}>
                  <div style={{
                    fontSize: '28px',
                    fontWeight: 'bold',
                    color: colors.primary,
                    marginBottom: '8px'
                  }}>
                    {loadingRevenue ? 'Loading...' : 
                      `Rp ${(totalRevenueChartData.reduce((sum, item) => sum + (item.value || 0), 0)).toLocaleString('id-ID')}`
                    }
                  </div>
                  <div style={{
                    fontSize: '14px',
                    color: '#6b7280',
                    fontWeight: '500'
                  }}>Current Period Value</div>
                </div>
              </div>

              {/* Tren Margin */}
              <div style={{
                background: 'white',
                borderRadius: '24px',
                padding: '32px',
                boxShadow: '0 20px 40px rgba(3, 91, 113, 0.1)',
                border: '1px solid rgba(3, 91, 113, 0.1)',
                transition: 'all 0.3s ease'
              }} onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-4px)';
                e.currentTarget.style.boxShadow = '0 25px 50px rgba(3, 91, 113, 0.15)';
              }} onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'translateY(0)';
                e.currentTarget.style.boxShadow = '0 20px 40px rgba(3, 91, 113, 0.1)';
              }}>
                <h4 style={{
                  fontSize: '18px',
                  fontWeight: '600',
                  color: colors.primary,
                  marginBottom: '24px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px'
                }}>
                  <div style={{
                    padding: '12px 12px 10px 10px',
                    background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
                    borderRadius: '14px',
                    color: 'white'
                  }}>
                    <Activity size={20} />
                  </div>
                  Tren Margin Rata-Rata
                </h4>
                <div style={{ height: '300px' }}>
                  {loadingMarginData ? (
                    <div style={{
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      height: '100%',
                      color: colors.primary,
                      fontSize: '16px'
                    }}>
                      Loading margin data...
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={marginTrendChartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(3, 91, 113, 0.1)" />
                        <XAxis 
                          dataKey="month" 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: colors.primary }}
                        />
                        <YAxis 
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 12, fill: colors.primary }}
                          tickFormatter={(value) => `${value}%`}
                        />
                        <Tooltip 
                          content={({ active, payload }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              const salesMarginDetails = data.salesMarginDetails || {};
                              const salesEntries = Object.entries(salesMarginDetails).sort((a, b) => b[1] - a[1]);
                              
                              return (
                                <div style={{
                                  backgroundColor: 'rgba(255, 255, 255, 0.95)',
                                  backdropFilter: 'blur(10px)',
                                  border: `2px solid ${colors.primary}`,
                                  borderRadius: '12px',
                                  padding: '16px',
                                  boxShadow: '0 10px 25px rgba(3, 91, 113, 0.2)',
                                  minWidth: '250px'
                                }}>
                                  <p style={{ margin: '0 0 12px 0', fontWeight: 'bold', color: colors.primary, fontSize: '16px', borderBottom: `2px solid ${colors.primary}20`, paddingBottom: '8px' }}>
                                    {data.month}
                                  </p>
                                  {salesEntries.length > 0 ? (
                                    <>
                                      <div style={{ marginBottom: '12px' }}>
                                        {salesEntries.map(([salesName, margin], idx) => (
                                          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', fontSize: '14px' }}>
                                            <span style={{ color: '#6b7280', marginRight: '12px' }}>{salesName}:</span>
                                            <span style={{ fontWeight: '600', color: '#1f2937' }}>{Math.round(margin * 100) / 100}%</span>
                                          </div>
                                        ))}
                                      </div>
                                      <div style={{ borderTop: `2px solid ${colors.primary}`, paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                                        <span style={{ color: colors.primary }}>Total Margin:</span>
                                        <span style={{ color: colors.primary }}>{data.marginRate}%</span>
                                      </div>
                                    </>
                                  ) : (
                                    <p style={{ margin: 0, color: '#9ca3af', fontSize: '14px' }}>Tidak ada data</p>
                                  )}
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="marginRate" 
                          stroke={colors.accent1} 
                          strokeWidth={4}
                          dot={{ fill: colors.accent1, strokeWidth: 2, r: 4 }}
                          activeDot={{ r: 6, fill: colors.secondary }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </div>
                <div style={{
                  marginTop: '20px',
                  paddingTop: '20px',
                  borderTop: '1px solid rgba(3, 91, 113, 0.1)'
                }}>
                  <div style={{
                    fontSize: '28px',
                    fontWeight: 'bold',
                    color: colors.primary,
                    marginBottom: '8px'
                  }}>{currentMarginRate.toFixed(2)}%</div>
                  <div style={{
                    fontSize: '14px',
                    color: '#6b7280',
                    fontWeight: '500'
                  }}>Total Akumulasi Margin (All Sales)</div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '40px'
          }}>
            
            {/* Top Performa Sales */}
            <div style={{
              background: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
              borderRadius: '28px',
              padding: '32px',
              boxShadow: '0 25px 50px rgba(3, 91, 113, 0.12), 0 8px 16px rgba(3, 91, 113, 0.08)',
              border: '1px solid rgba(3, 91, 113, 0.08)',
              transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.1)',
              position: 'relative',
              overflow: 'hidden'
            }} onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-8px) scale(1.01)';
              e.currentTarget.style.boxShadow = '0 35px 60px rgba(3, 91, 113, 0.18), 0 12px 24px rgba(3, 91, 113, 0.12)';
            }} onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0) scale(1)';
              e.currentTarget.style.boxShadow = '0 25px 50px rgba(3, 91, 113, 0.12), 0 8px 16px rgba(3, 91, 113, 0.08)';
            }}>
              {/* Background Decoration */}
              <div style={{
                position: 'absolute',
                top: '-50px',
                right: '-50px',
                width: '150px',
                height: '150px',
                background: `linear-gradient(135deg, ${colors.primary}15 0%, ${colors.secondary}25 100%)`,
                borderRadius: '50%',
                zIndex: 0
              }} />
              
              <h4 style={{
                fontSize: '20px',
                fontWeight: '700',
                color: colors.primary,
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                gap: '16px',
                position: 'relative',
                zIndex: 1
              }}>
                <div style={{
                  padding: '14px',
                  background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
                  borderRadius: '18px',
                  color: 'white',
                  boxShadow: '0 8px 20px rgba(3, 91, 113, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}>
                  <Crown size={22} />
                </div>
                Top Performa Sales
                <span style={{
                  marginLeft: 'auto',
                  fontSize: '35px',
                  fontWeight: '600',
                  color: colors.primary,
                  borderRadius: '20px',
                  transform: 'translateX(-1px)'
                }}>
                  🏆
                </span>
              </h4>
              
              <div style={{ 
                marginBottom: '20px', 
                fontSize: '14px', 
                color: colors.primary,
                fontWeight: '500',
                position: 'relative',
                zIndex: 1
              }}>
              Sales dengan pencapaian tertinggi saat ini
              </div>
              
              <div style={{ 
                display: 'flex', 
                flexDirection: 'column', 
                gap: '20px', 
                marginBottom: '28px',
                position: 'relative',
                zIndex: 1 
              }}>
                {loadingSalesPerformance ? (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    height: '160px',
                    color: colors.primary,
                    fontSize: '16px',
                    gap: '12px'
                  }}>
                    <div style={{
                      width: '40px',
                      height: '40px',
                      border: `3px solid ${colors.primary}20`,
                      borderTop: `3px solid ${colors.primary}`,
                      borderRadius: '50%',
                      animation: 'spin 1s linear infinite'
                    }} />
                    Memuat data sales...
                  </div>
                ) : topSales.length === 0 ? (
                  <div style={{
                    padding: '32px 24px',
                    backgroundColor: '#f8fafc',
                    borderRadius: '20px',
                    textAlign: 'center',
                    color: '#64748b',
                    border: '2px dashed #e2e8f0',
                    transition: 'all 0.3s ease'
                  }}>
                    <div style={{ fontSize: '48px', marginBottom: '12px' }}>📊</div>
                    <div style={{ fontWeight: '600', marginBottom: '8px' }}>Belum ada data pencapaian</div>
                    <div style={{ fontSize: '14px' }}>Data akan muncul ketika sales mulai mencapai target</div>
                  </div>
                ) : (
                  topSales.map((item, index) => {
                    const rankIcons = [<Crown key="crown" />, <Award key="award" />, <Star key="star" />];
                    const rankGradients = [
                      `linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)`,
                      `linear-gradient(135deg, #64748b 0%, #94a3b8 100%)`,
                      `linear-gradient(135deg, #8b5cf6 0%, #a78bfa 100%)`
                    ];
                    
                    return (
                      <div 
                        key={item.name}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '24px',
                          borderRadius: '20px',
                          background: `linear-gradient(135deg, ${colors.primary}08 0%, ${colors.secondary}12 100%)`,
                          border: `1.5px solid ${colors.primary}15`,
                          position: 'relative',
                          transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.1)',
                          overflow: 'hidden'
                        }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.transform = 'scale(1.03) translateX(8px)';
                          e.currentTarget.style.background = `linear-gradient(135deg, ${colors.primary}12 0%, ${colors.secondary}18 100%)`;
                          e.currentTarget.style.boxShadow = '0 15px 30px rgba(3, 91, 113, 0.15), 0 5px 15px rgba(3, 91, 113, 0.1)';
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.transform = 'scale(1) translateX(0)';
                          e.currentTarget.style.background = `linear-gradient(135deg, ${colors.primary}08 0%, ${colors.secondary}12 100%)`;
                          e.currentTarget.style.boxShadow = 'none';
                        }}
                      >
                        {/* Rank Badge */}
                        <div style={{
                          position: 'absolute',
                          top: '16px',
                          left: '16px',
                          width: '28px',
                          height: '28px',
                          borderRadius: '8px',
                          background: rankGradients[index],
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontWeight: '800',
                          fontSize: '14px',
                          boxShadow: '0 4px 12px rgba(0,0,0,0.15)'
                        }}>
                          {item.rank}
                        </div>
                        
                        <div style={{ display: 'flex', alignItems: 'center', gap: '20px', marginLeft: '36px' }}>
                          <div style={{
                            width: '56px',
                            height: '56px',
                            borderRadius: '18px',
                            background: rankGradients[index],
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'white',
                            fontWeight: '700',
                            fontSize: '20px',
                            boxShadow: '0 8px 20px rgba(0,0,0,0.2)',
                            transition: 'transform 0.3s ease'
                          }}>
                            {rankIcons[item.rank - 1]}
                          </div>
                          <div>
                            <div style={{ 
                              fontSize: '17px', 
                              fontWeight: '700', 
                              color: '#0f172a',
                              marginBottom: '4px'
                            }}>
                              {item.name}
                            </div>
                            <div style={{ 
                              fontSize: '13px', 
                              color: '#64748b', 
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px'
                            }}>
                              <span>🎯 Pencapaian: </span>
                              <span style={{ 
                                fontWeight: '600', 
                                color: colors.primary,
                                background: 'rgba(3, 91, 113, 0.1)',
                                padding: '2px 8px',
                                borderRadius: '6px'
                              }}>
                                Rp {item.pencapaian?.toLocaleString('id-ID')}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              
              <div style={{
                padding: '20px 24px',
                background: `linear-gradient(135deg, ${colors.primary}10 0%, ${colors.secondary}15 100%)`,
                borderRadius: '18px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                border: `1.5px solid ${colors.primary}15`,
                position: 'relative',
                zIndex: 1,
                transition: 'all 0.3s ease'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    padding: '10px',
                    background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%)`,
                    borderRadius: '12px',
                    color: 'white',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <TrendingUp size={18} />
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: '700', color: '#0f172a' }}>Total Akumulasi Pencapaian</div>
                  </div>
                </div>
                <div style={{ 
                  fontSize: '22px', 
                  fontWeight: '800', 
                  color: colors.primary,
                  background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%)`,
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent'
                }}>
                  Rp {totalPencapaianSemuaSales.toLocaleString('id-ID')}
                </div>
              </div>
            </div>

            {/* Status Penawaran */}
            <div style={{
              background: 'white',
              borderRadius: '24px',
              padding: '32px',
              boxShadow: '0 20px 40px rgba(3, 91, 113, 0.1)',
              border: '1px solid rgba(3, 91, 113, 0.1)',
              transition: 'all 0.3s ease'
            }} onMouseEnter={(e) => {
              e.currentTarget.style.transform = 'translateY(-4px)';
              e.currentTarget.style.boxShadow = '0 25px 50px rgba(3, 91, 113, 0.15)';
            }} onMouseLeave={(e) => {
              e.currentTarget.style.transform = 'translateY(0)';
              e.currentTarget.style.boxShadow = '0 20px 40px rgba(3, 91, 113, 0.1)';
            }}>
              <h4 style={{
                fontSize: '18px',
                fontWeight: '600',
                color: colors.primary,
                marginBottom: '24px',
                display: 'flex',
                alignItems: 'center',
                gap: '12px'
              }}>
                <div style={{
                  padding: '12px 12px 10px 10px',
                  background: `linear-gradient(135deg, ${colors.secondary} 0%, ${colors.primary} 100%)`,
                  borderRadius: '14px',
                  color: 'white'
                }}>                
                  <PieChartIcon size={20} />
                </div>
                Status Penawaran
              </h4>
              <div style={{ height: '220px', marginBottom: '24px' }}>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusPenawaranData}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={100}
                      paddingAngle={2}
                      dataKey="value"
                    >
                      {statusPenawaranData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {statusPenawaranData.map((item, index) => (
                  <div key={index} style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    fontSize: '15px',
                    padding: '12px 16px',
                    background: 'rgba(3, 91, 113, 0.05)',
                    borderRadius: '12px'
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div style={{
                        width: '14px',
                        height: '14px',
                        borderRadius: '50%',
                        backgroundColor: item.color
                      }} />
                      <span style={{ color: colors.primary }}>{item.name}</span>
                    </div>
                    <span style={{ fontWeight: '600', color: colors.primary, fontSize: '16px' }}>
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Status Penawaran Modal */}
      <AnimatePresence>
        {showStatusModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: 'rgba(3, 91, 113, 0.3)',
              backdropFilter: 'blur(2px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 1000,
              padding: '20px'
            }}
            onClick={() => setShowStatusModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 50 }}
              animate={{ 
                scale: 1, 
                opacity: 1, 
                y: 0,
                rotate: [0, 0.5, -0.5, 0]
              }}
              exit={{ scale: 0.9, opacity: 0, y: 50 }}
              transition={{
                duration: 0.5,
                ease: [0.4, 0, 0.2, 1]
              }}
              style={{
                background: 'white',
                borderRadius: '24px',
                padding: '28px',
                maxWidth: '480px',
                width: '100%',
                maxHeight: '80vh',
                overflow: 'auto',
                boxShadow: '0 40px 80px rgba(3, 91, 113, 0.3)',
                border: '1px solid rgba(3, 91, 113, 0.2)',
                position: 'relative'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              
              {/* Background Decorative Elements */}
              <div style={{
                position: 'absolute',
                top: 0,
                right: 0,
                width: '80px',
                height: '80px',
                background: `linear-gradient(135deg, ${colors.primary}20 0%, ${colors.secondary}20 100%)`,
                borderRadius: '0 24px 0 60px',
                zIndex: 0
              }} />
              
              <div style={{
                position: 'absolute',
                bottom: 0,
                left: 0,
                width: '60px',
                height: '60px',
                background: `linear-gradient(135deg, ${colors.tertiary}15 0%, ${colors.accent1}15 100%)`,
                borderRadius: '0 40px 0 24px',
                zIndex: 0
              }} />

              {/* Modal Content */}
              <div style={{ position: 'relative', zIndex: 1 }}>
                
                {/* Modal Header */}
                <motion.div 
                  initial={{ y: -30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.5 }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '24px',
                    paddingBottom: '18px',
                    borderBottom: `2px solid ${colors.primary}15`
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '14px'
                  }}>
                    <motion.div
                      whileHover={{ scale: 1.1, rotate: 5 }}
                      style={{
                        padding: '12px 14px 10px 14px',
                        background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.secondary} 100%)`,
                        borderRadius: '14px',
                        boxShadow: '0 12px 24px rgba(3, 91, 113, 0.3)'
                      }}
                    >
                      <Activity style={{ width: '22px', height: '22px', color: 'white' }} />
                    </motion.div>
                    <div>
                      <h2 style={{
                        fontSize: '22px',
                        fontWeight: '800',
                        background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.accent1} 100%)`,
                        backgroundClip: 'text',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                        margin: 0
                      }}>
                        Status Penawaran
                      </h2>
                      <p style={{
                        fontSize: '14px',
                        color: colors.primary,
                        opacity: '0.7',
                        margin: '4px 0 0 0',
                        fontWeight: '500'
                      }}>
                        Ringkasan lengkap status penawaran
                      </p>
                    </div>
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.1, rotate: 90 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={() => setShowStatusModal(false)}
                    style={{
                      padding: '8px',
                      borderRadius: '12px',
                      border: 'none',
                      background: 'rgba(3, 91, 113, 0.1)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <X style={{ width: '20px', height: '20px', color: colors.primary }} />
                  </motion.button>
                </motion.div>

                {/* Status Cards Grid */}
                <motion.div 
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.3, duration: 0.5 }}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr',
                    gap: '18px',
                    marginBottom: '24px'
                  }}
                >
                  {statusData.map((item, index) => {
                    const IconComponent = item.icon;
                    const cardColor = {
                      gradient: `linear-gradient(135deg, ${item.color}15 0%, ${item.color}05 100%)`,
                      border: `${item.color}90`,
                      iconBg: item.color
                    };

                    return (
                      <motion.div 
                        key={index}
                        initial={{ x: -50, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        transition={{ delay: 0.4 + (index * 0.1), duration: 0.5 }}
                        whileHover={{ y: -4, scale: 1.02 }}
                        style={{
                          background: cardColor.gradient,
                          backdropFilter: 'blur(10px)',
                          borderRadius: '18px',
                          padding: '20px',
                          border: `2px solid ${cardColor.border}`,
                          position: 'relative',
                          overflow: 'hidden',
                          cursor: 'pointer'
                        }}
                      >
                        {/* Animated Background Element */}
                        <motion.div
                          animate={{ 
                            rotate: [0, 360],
                            scale: [1, 1.2, 1]
                          }}
                          transition={{
                            rotate: { duration: 20, repeat: Infinity, ease: "linear" },
                            scale: { duration: 4, repeat: Infinity, ease: "easeInOut" }
                          }}
                          style={{
                            position: 'absolute',
                            top: '-30%',
                            right: '-30%',
                            width: '80px',
                            height: '80px',
                            background: `radial-gradient(circle, ${cardColor.iconBg}15 0%, transparent 70%)`,
                            borderRadius: '50%',
                          }}
                        />
                        
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          position: 'relative',
                          zIndex: 1
                        }}>
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '16px'
                          }}>
                            <motion.div
                              whileHover={{ scale: 1.1, rotate: 5 }}
                              style={{
                                padding: '16px 14px 12px 14px',
                                background: 'rgba(255, 255, 255, 0.9)',
                                borderRadius: '14px',
                                boxShadow: '0 8px 20px rgba(3, 91, 113, 0.1)',
                                border: `1px solid ${cardColor.iconBg}90`,
                              }}
                            >
                              <IconComponent style={{ 
                                width: '22px',
                                height: '22px',
                                color: cardColor.iconBg 
                              }} />
                            </motion.div>
                            <div>
                              <h3 style={{
                                fontSize: '16px',
                                fontWeight: '700',
                                color: colors.primary,
                                margin: '0 0 4px 0'
                              }}>
                                {item.status}
                              </h3>
                              <p style={{
                                fontSize: '14px',
                                color: colors.primary,
                                opacity: '0.6',
                                margin: 0,
                                fontWeight: '500'
                              }}>
                                Total penawaran
                              </p>
                            </div>
                          </div>
                          <div style={{
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'flex-end',
                            gap: '4px'
                          }}>
                            <motion.span
                              initial={{ scale: 0 }}
                              animate={{ scale: 1 }}
                              transition={{ delay: 0.6 + (index * 0.1), type: "spring", stiffness: 300 }}
                              style={{
                                fontSize: '26px',
                                fontWeight: '800',
                                color: cardColor.iconBg,
                                lineHeight: '1'
                              }}
                            >
                              {item.count}
                            </motion.span>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>

                {/* Summary Footer */}
                <motion.div
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.7, duration: 0.5 }}
                  style={{
                    background: `linear-gradient(135deg, ${colors.primary}05 0%, ${colors.secondary}05 100%)`,
                    backdropFilter: 'blur(10px)',
                    borderRadius: '18px',
                    padding: '20px',
                    border: `2px solid ${colors.primary}25`,
                    textAlign: 'center'
                  }}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px'
                  }}>
                    <span style={{
                      fontSize: '15px',
                      fontWeight: '600',
                      color: colors.primary,
                      opacity: '0.8'
                    }}>
                      Total Semua Penawaran:
                    </span>
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ delay: 0.9, type: "spring", stiffness: 300 }}
                      style={{
                        fontSize: '22px',
                        fontWeight: '800',
                        background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.accent1} 100%)`,
                        backgroundClip: 'text',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent'
                      }}
                    >
                      {loading ? (
                        <motion.div
                          animate={{ rotate: 360 }}
                          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          <div style={{
                            width: '16px',
                            height: '16px',
                            border: `3px solid ${colors.primary}30`,
                            borderTop: `3px solid ${colors.primary}`,
                            borderRadius: '50%',
                          }} />
                          Loading...
                        </motion.div>
                      ) : (
                        (dashboardStats?.totalPenawaran || 0).toLocaleString('id-ID')
                      )}
                    </motion.span>
                  </div>
                </motion.div>

                {/* Action Buttons */}
                <motion.div
                  initial={{ y: 30, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.8, duration: 0.5 }}
                  style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: '20px',
                    marginTop: '36px'
                  }}
                >
                  <motion.button
                    whileHover={{ scale: 1.02, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => setShowStatusModal(false)}
                    style={{
                      background: `linear-gradient(135deg, ${colors.primary} 0%, ${colors.accent1} 100%)`,
                      color: '#ffffff',
                      border: 'none',
                      padding: '18px 36px',
                      borderRadius: '14px',
                      fontWeight: '600',
                      fontSize: '15px',
                      cursor: 'pointer',
                      boxShadow: `0 6px 20px rgba(3, 91, 113, 0.3)`,
                      letterSpacing: '0.02em'
                    }}
                  >
                    Tutup
                  </motion.button>
                </motion.div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Penawaran Modal */}
      {showDetailModal && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }} onClick={() => setShowDetailModal(null)}>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '16px',
            padding: '24px',
            maxWidth: '600px',
            maxHeight: '80vh',
            width: '90%',
            overflow: 'auto',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)'
          }} onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: '20px',
              paddingBottom: '16px',
              borderBottom: '2px solid #f3f4f6'
            }}>
              <h3 style={{
                margin: 0,
                fontSize: '20px',
                fontWeight: 'bold',
                color: '#1f2937',
                display: 'flex',
                alignItems: 'center',
                gap: '8px'
              }}>
                {showDetailModal === 'ditolak' && (
                  <>
                    <XCircle style={{ width: '24px', height: '24px', color: '#ef4444' }} />
                    Detail Penawaran Ditolak
                  </>
                )}
                {showDetailModal === 'menunggu' && (
                  <>
                    <Clock style={{ width: '24px', height: '24px', color: '#f59e42' }} />
                    Detail Penawaran Menunggu
                  </>
                )}
                {showDetailModal === 'disetujui' && (
                  <>
                    <CheckCircle style={{ width: '24px', height: '24px', color: '#10b981' }} />
                    Detail Penawaran Disetujui
                  </>
                )}
              </h3>
              <button
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '8px',
                  borderRadius: '8px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  hover: 'backgroundColor: #f3f4f6'
                }}
                onClick={() => setShowDetailModal(null)}
              >
                <X style={{ width: '20px', height: '20px', color: '#6b7280' }} />
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ maxHeight: '400px', overflowY: 'auto' }}>
              {dashboardStats?.recentPenawaran && dashboardStats.recentPenawaran.length > 0 ? (
                <div>
                  {dashboardStats.recentPenawaran
                    .filter(p => {
                      const status = p.status?.toLowerCase();
                      if (showDetailModal === 'ditolak') {
                        return status === 'ditolak' || status === 'rejected' || status === 'decline';
                      } else if (showDetailModal === 'menunggu') {
                        return status === 'pending' || status === 'menunggu' || status === 'waiting' || status === 'in_review';
                      } else if (showDetailModal === 'disetujui') {
                        return status === 'approved' || status === 'disetujui' || status === 'accept' || status === 'completed';
                      }
                      return false;
                    })
                    .map((p, idx) => (
                      <div key={idx} style={{
                        marginBottom: '16px',
                        padding: '16px',
                        backgroundColor: '#f9fafb',
                        borderRadius: '12px',
                        border: '1px solid #e5e7eb'
                      }}>
                        <div style={{ marginBottom: '8px' }}>
                          <span style={{ fontWeight: '600', color: '#374151' }}>Pelanggan:</span>
                          <span style={{ marginLeft: '8px', color: '#6b7280' }}>
                            {p.nama_pelanggan || p.pelanggan || '-'}
                          </span>
                        </div>
                        <div style={{ marginBottom: '8px' }}>
                          <span style={{ fontWeight: '600', color: '#374151' }}>Kontrak:</span>
                          <span style={{ marginLeft: '8px', color: '#6b7280' }}>
                            {p.nomor_kontrak || '-'}
                          </span>
                        </div>
                        <div style={{ marginBottom: '8px' }}>
                          <span style={{ fontWeight: '600', color: '#374151' }}>Sales:</span>
                          <span style={{ marginLeft: '8px', color: '#6b7280' }}>
                            {p.data_user?.nama_user || p.sales || '-'}
                          </span>
                        </div>
                        <div>
                          <span style={{ fontWeight: '600', color: '#374151' }}>Tanggal:</span>
                          <span style={{ marginLeft: '8px', color: '#6b7280' }}>
                            {p.tanggal_dibuat ? new Date(p.tanggal_dibuat).toLocaleDateString('id-ID') : '-'}
                          </span>
                        </div>
                      </div>
                    ))}
                </div>
              ) : (
                <div style={{
                  textAlign: 'center',
                  padding: '40px 20px',
                  color: '#6b7280'
                }}>
                  <div style={{ fontSize: '48px', marginBottom: '16px' }}>📋</div>
                  <div style={{ fontSize: '16px', fontWeight: '500' }}>
                    Tidak ada penawaran {showDetailModal === 'ditolak' ? 'yang ditolak' : 
                                         showDetailModal === 'menunggu' ? 'yang menunggu' : 
                                         'yang disetujui'}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div style={{
              marginTop: '20px',
              paddingTop: '16px',
              borderTop: '1px solid #e5e7eb',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center'
            }}>
              <div style={{ fontSize: '14px', color: '#6b7280' }}>
                Total: {dashboardStats?.recentPenawaran ? 
                  dashboardStats.recentPenawaran.filter(p => {
                    const status = p.status?.toLowerCase();
                    if (showDetailModal === 'ditolak') {
                      return status === 'ditolak' || status === 'rejected' || status === 'decline';
                    } else if (showDetailModal === 'menunggu') {
                      return status === 'pending' || status === 'menunggu' || status === 'waiting' || status === 'in_review';
                    } else if (showDetailModal === 'disetujui') {
                      return status === 'approved' || status === 'disetujui' || status === 'accept' || status === 'completed';
                    }
                    return false;
                  }).length : 0} penawaran
              </div>
              <div style={{ display: 'flex', gap: '12px' }}>
                <button
                  style={{
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: 'none',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '500',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                  onClick={() => navigateToDataPenawaran(showDetailModal)}
                >
                  📊 Selengkapnya
                </button>
                <button
                  style={{
                    backgroundColor: '#3b82f6',
                    color: 'white',
                    border: 'none',
                    padding: '8px 16px',
                    borderRadius: '8px',
                    cursor: 'pointer',
                    fontSize: '14px',
                    fontWeight: '500'
                  }}
                  onClick={() => setShowDetailModal(null)}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <div style={{
        position: 'relative',
        bottom: '0',
        left: '0',
        right: '0',
        textAlign: 'center',
        padding: '8px 20px',
        color: colors.primary,
        fontSize: '14px',
        opacity: 0.7,
        zIndex: 100,
        backdropFilter: 'blur(5px)'
      }}>
        © {new Date().getFullYear()} PLN Icon Plus • Financial Network Feasibility System 
      </div>
    </div>
  );
};

export default Dashboard;