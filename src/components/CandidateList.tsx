import { useState } from 'react';
import { Download, Search, X } from 'lucide-react';
import { supabase } from '../supabaseClient';

interface CandidateListProps {
  candidates: any[];
  loading: boolean;
  loadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  refresh: () => void;

  // Filter props
  searchTerm: string;
  setSearchTerm: (value: string) => void;
  statusFilter: string;
  setStatusFilter: (value: string) => void;
  positionFilter: string;
  setPositionFilter: (value: string) => void;
  dateFrom: string;
  setDateFrom: (value: string) => void;
  dateTo: string;
  setDateTo: (value: string) => void;
  sortBy: 'newest' | 'oldest' | 'name';
  setSortBy: (value: 'newest' | 'oldest' | 'name') => void;
}

const statusOptions = ['New', 'Interviewing', 'Hired', 'Rejected'];

export default function CandidateList({
  candidates,
  loading,
  loadingMore = false,
  hasMore = false,
  onLoadMore,
  refresh,
  searchTerm,
  setSearchTerm,
  statusFilter,
  setStatusFilter,
  positionFilter,
  setPositionFilter,
  dateFrom,
  setDateFrom,
  dateTo,
  setDateTo,
  sortBy,
  setSortBy,
}: CandidateListProps) {

  const [updatingId, setUpdatingId] = useState<string | null>(null);

  // Hàm cập nhật trạng thái
  const updateStatus = async (id: string, newStatus: string) => {
    setUpdatingId(id);

    const { error } = await supabase
      .from('candidates')
      .update({ status: newStatus })
      .eq('id', id);

    if (error) {
      alert('Cập nhật trạng thái thất bại: ' + error.message);
    } else {
      refresh(); // Refresh danh sách sau khi cập nhật
    }

    setUpdatingId(null);
  };

  const uniquePositions = Array.from(new Set(candidates.map((c) => c.applied_position)));

  const clearFilters = () => {
    setSearchTerm('');
    setStatusFilter('');
    setPositionFilter('');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <div className="bg-white rounded-xl shadow-md overflow-hidden">
      {/* Bộ lọc */}
      <div className="p-6 border-b bg-gray-50">
        <div className="flex items-center gap-2 mb-4">
          <Search size={20} />
          <h3 className="font-semibold">Tìm kiếm & Lọc ứng viên</h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Tìm kiếm */}
          <div>
            <input
              type="text"
              placeholder="Tìm theo tên hoặc vị trí..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Trạng thái */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="">Tất cả trạng thái</option>
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Vị trí */}
          <div>
            <select
              value={positionFilter}
              onChange={(e) => setPositionFilter(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="">Tất cả vị trí</option>
              {uniquePositions.map((pos) => (
                <option key={pos} value={pos}>
                  {pos}
                </option>
              ))}
            </select>
          </div>

          {/* Ngày từ */}
          <div>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg"
            />
          </div>

          {/* Ngày đến */}
          <div>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full p-3 border border-gray-300 rounded-lg"
            />
          </div>

          {/* Sắp xếp */}
          <div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'oldest' | 'name')}
              className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            >
              <option value="newest">Mới nhất</option>
              <option value="oldest">Cũ nhất</option>
              <option value="name">Theo tên A-Z</option>
            </select>
          </div>
        </div>

        <button
          onClick={clearFilters}
          className="mt-4 text-sm text-red-600 hover:text-red-700 flex items-center gap-1"
        >
          <X size={16} /> Xóa tất cả bộ lọc
        </button>
      </div>

      {/* Danh sách ứng viên */}
      <div className="p-6">
        <p className="text-sm text-gray-500 mb-4">
          Hiển thị {candidates.length} ứng viên
        </p>

        {loading ? (
          <div className="text-center py-16">Đang tải danh sách...</div>
        ) : candidates.length === 0 ? (
          <div className="text-center py-16 text-gray-500">
            Không tìm thấy ứng viên nào phù hợp với bộ lọc.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {candidates.map((candidate) => (
              <div key={candidate.id} className="py-6 hover:bg-gray-50 px-2 rounded-lg transition">
                <div className="flex justify-between items-start">
                  <div>
                    <h3 className="font-semibold text-lg">{candidate.full_name}</h3>
                    <p className="text-gray-600 mt-1">{candidate.applied_position}</p>
                  </div>

                  <div className="flex items-center gap-3">
                    <select
                      value={candidate.status}
                      onChange={(e) => updateStatus(candidate.id, e.target.value)}
                      disabled={updatingId === candidate.id}
                      className="px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 disabled:opacity-70"
                    >
                      {statusOptions.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>

                    {candidate.resume_url && (
                      <a
                        href={candidate.resume_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-blue-600 hover:text-blue-700 transition"
                      >
                        <Download size={18} />
                        CV
                      </a>
                    )}
                  </div>
                </div>

                <p className="text-xs text-gray-400 mt-3">
                  Ngày nộp: {new Date(candidate.created_at).toLocaleDateString('vi-VN')}
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Nút Load More (dùng cho Cursor-based Pagination) */}
        {hasMore && onLoadMore && (
          <div className="mt-8 text-center">
            <button
              onClick={onLoadMore}
              disabled={loadingMore}
              className="px-8 py-3 bg-blue-600 text-white font-medium rounded-xl hover:bg-blue-700 disabled:opacity-60 transition"
            >
              {loadingMore ? 'Đang tải thêm...' : 'Tải thêm ứng viên'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}