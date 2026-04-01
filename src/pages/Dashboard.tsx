import { useEffect, useState, useMemo } from 'react';
import { supabase } from '../supabaseClient';
import CandidateForm from '../components/CandidateForm';
import CandidateList from '../components/CandidateList';
import { Users, TrendingUp } from 'lucide-react';

interface AnalyticsData {
    totalCandidates: number;
    statusDistribution: { status: string; count: number; percentage: number }[];
    topPositions: { position: string; count: number }[];
    recentCandidates: any[];
}

export default function Dashboard() {
    const [candidates, setCandidates] = useState<any[]>([]);
    const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
    const [loading, setLoading] = useState(true);
    const [analyticsLoading, setAnalyticsLoading] = useState(true);

    // Filter states
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [positionFilter, setPositionFilter] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'name'>('newest');
    const [nextCursor, setNextCursor] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);

    const fetchCandidates = async (isLoadMore = false) => {
        if (!isLoadMore) {
            setLoading(true);
            setCandidates([]);
        } else {
            setLoadingMore(true);
        }

        const currentLimit = isLoadMore ? 5 : 2;   // Lần đầu 2, sau đó 5

        const { data, error } = await supabase.functions.invoke('get-candidates', {
            body: {
                cursor: isLoadMore ? nextCursor : null,
                limit: currentLimit,
                searchTerm,
                statusFilter,
                positionFilter,
            },
        });

        if (error) {
            console.error("Fetch candidates error:", error);
        } else if (data.success) {
            if (isLoadMore) {
                setCandidates(prev => [...prev, ...data.data]);
            } else {
                setCandidates(data.data);
            }
            setNextCursor(data.nextCursor);
            setHasMore(data.hasMore);
        }

        setLoading(false);
        setLoadingMore(false);
    };

    const fetchAnalytics = async () => {
        setAnalyticsLoading(true);
        const { data, error } = await supabase.functions.invoke('analytics');

        if (error) {
            console.error("Analytics error:", error);
        } else {
            setAnalytics(data);
        }
        setAnalyticsLoading(false);
    };

    useEffect(() => {
        fetchCandidates(false);
        fetchAnalytics();

        const channel = supabase
            .channel('candidates')
            .on('postgres_changes', { event: '*', schema: 'public', table: 'candidates' }, () => {
                fetchCandidates(false);
                fetchAnalytics();        // Cập nhật analytics realtime
            })
            .subscribe();

        return () => { supabase.removeChannel(channel); }
    }, []);

    // Filtered candidates (giữ nguyên logic cũ)
    const filteredCandidates = useMemo(() => {
        let result = [...candidates];

        if (searchTerm.trim()) {
            const term = searchTerm.toLowerCase();
            result = result.filter(c =>
                c.full_name.toLowerCase().includes(term) ||
                c.applied_position.toLowerCase().includes(term)
            );
        }

        if (statusFilter) result = result.filter(c => c.status === statusFilter);
        if (positionFilter) result = result.filter(c => c.applied_position === positionFilter);
        if (dateFrom) result = result.filter(c => new Date(c.created_at) >= new Date(dateFrom));
        if (dateTo) {
            const to = new Date(dateTo);
            to.setHours(23, 59, 59);
            result = result.filter(c => new Date(c.created_at) <= to);
        }

        if (sortBy === 'newest') result.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        if (sortBy === 'oldest') result.sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        if (sortBy === 'name') result.sort((a, b) => a.full_name.localeCompare(b.full_name));

        return result;
    }, [candidates, searchTerm, statusFilter, positionFilter, dateFrom, dateTo, sortBy]);

    return (
        <div className="min-h-screen bg-gray-100 p-6">
            <div className="max-w-7xl mx-auto">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-4xl font-bold text-gray-800">Quản lý Ứng viên</h1>
                    <button
                        onClick={() => supabase.auth.signOut()}
                        className="bg-red-500 hover:bg-red-600 text-white px-5 py-2.5 rounded-lg transition"
                    >
                        Đăng xuất
                    </button>
                </div>

                {/* ==================== ANALYTICS CARDS ==================== */}
                <div className="mb-10">
                    <h2 className="text-2xl font-semibold mb-5 flex items-center gap-2">
                        <TrendingUp className="text-blue-600" /> Thống kê tổng quan
                    </h2>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Card 1: Tổng ứng viên */}
                        <div className="bg-white rounded-2xl shadow p-6">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-gray-500 text-sm">Tổng số ứng viên</p>
                                    <p className="text-4xl font-bold mt-2">
                                        {analyticsLoading ? '...' : analytics?.totalCandidates || 0}
                                    </p>
                                </div>
                                <Users className="w-12 h-12 text-blue-600 opacity-80" />
                            </div>
                        </div>

                        {/* Card 2: Top vị trí */}
                        <div className="bg-white rounded-2xl shadow p-6">
                            <p className="text-gray-500 text-sm mb-3">Top vị trí ứng tuyển</p>
                            {analytics && analytics?.topPositions?.length > 0 ? (
                                analytics.topPositions.map((item, idx) => (
                                    <div key={idx} className="flex justify-between text-sm py-1">
                                        <span>{item.position}</span>
                                        <span className="font-semibold">{item.count} người</span>
                                    </div>
                                ))
                            ) : (
                                <p className="text-gray-400">Chưa có dữ liệu</p>
                            )}
                        </div>

                        {/* Card 3: Trạng thái */}
                        <div className="bg-white rounded-2xl shadow p-6 col-span-1 lg:col-span-2">
                            <p className="text-gray-500 text-sm mb-3">Tỷ lệ trạng thái</p>
                            <div className="space-y-3">
                                {analytics?.statusDistribution?.map((item) => (
                                    <div key={item.status}>
                                        <div className="flex justify-between text-sm mb-1">
                                            <span>{item.status}</span>
                                            <span>{item.count} ({item.percentage}%)</span>
                                        </div>
                                        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                            <div
                                                className="h-full bg-blue-600 rounded-full"
                                                style={{ width: `${item.percentage}%` }}
                                            />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* Form + Danh sách */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                    <div className="lg:col-span-1">
                        <CandidateForm onSuccess={() => {
                            fetchCandidates(false);
                            fetchAnalytics();
                        }} />
                    </div>

                    <div className="lg:col-span-2">
                        <CandidateList
                            candidates={filteredCandidates}
                            loading={loading}
                            loadingMore={loadingMore}
                            hasMore={hasMore} 
                            onLoadMore={() => fetchCandidates(true)}
                            refresh={() => {
                                fetchCandidates();
                                fetchAnalytics();
                            }}
                            searchTerm={searchTerm}
                            setSearchTerm={setSearchTerm}
                            statusFilter={statusFilter}
                            setStatusFilter={setStatusFilter}
                            positionFilter={positionFilter}
                            setPositionFilter={setPositionFilter}
                            dateFrom={dateFrom}
                            setDateFrom={setDateFrom}
                            dateTo={dateTo}
                            setDateTo={setDateTo}
                            sortBy={sortBy}
                            setSortBy={setSortBy}
                        />
                    </div>
                </div>
            </div>
        </div>
    );
}