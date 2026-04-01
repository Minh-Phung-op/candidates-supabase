import { useState } from 'react';
import { supabase } from '../supabaseClient';

interface CandidateFormProps {
  onSuccess: () => void;
}

interface UploadingFile {
  file: File;
  progress: number;
  status: 'uploading' | 'success' | 'error';
  error?: string;
  resumeUrl?: string;
}

export default function CandidateForm({ onSuccess }: CandidateFormProps) {
  const [fullName, setFullName] = useState('');
  const [appliedPosition, setAppliedPosition] = useState('');
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const MAX_FILES = 5;

  const handleFilesSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    if (files.length > MAX_FILES) {
      alert(`Chỉ được chọn tối đa ${MAX_FILES} file cùng lúc`);
      return;
    }

    const newUploadingFiles: UploadingFile[] = files.map(file => ({
      file,
      progress: 0,
      status: 'uploading'
    }));

    setUploadingFiles(newUploadingFiles);
  };

  const uploadFile = async (file: File, index: number): Promise<string> => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error("Vui lòng đăng nhập lại");

    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const filePath = `${user.id}/${fileName}`;

    // Upload file (không dùng onUploadProgress vì Supabase không hỗ trợ)
    const { error: uploadError } = await supabase.storage
      .from('resumes')
      .upload(filePath, file, { upsert: true });

    if (uploadError) throw uploadError;

    // Giả lập progress hoàn thành
    setUploadingFiles(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], progress: 100 };
      return updated;
    });

    const { data: urlData } = supabase.storage.from('resumes').getPublicUrl(filePath);
    return urlData.publicUrl;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName || !appliedPosition || uploadingFiles.length === 0) {
      alert('Vui lòng nhập đầy đủ thông tin và chọn ít nhất 1 file CV');
      return;
    }

    setIsSubmitting(true);

    try {
      const uploadPromises = uploadingFiles.map((item, index) =>
        uploadFile(item.file, index)
          .then(resumeUrl => {
            setUploadingFiles(prev => {
              const updated = [...prev];
              updated[index] = { ...updated[index], status: 'success', resumeUrl, progress: 100 };
              return updated;
            });
            return resumeUrl;
          })
          .catch(err => {
            setUploadingFiles(prev => {
              const updated = [...prev];
              updated[index] = { ...updated[index], status: 'error', error: err.message };
              return updated;
            });
            throw err;
          })
      );

      const results = await Promise.allSettled(uploadPromises);

      // Gọi Edge Function cho các file upload thành công
      let successCount = 0;
      for (const result of results) {
        if (result.status === 'fulfilled') {
          await supabase.functions.invoke('add-candidate', {
            body: {
              full_name: fullName,
              applied_position: appliedPosition,
              status: 'New',
              resume_url: result.value,
            },
          });
          successCount++;
        }
      }

      alert(`✅ Đã thêm thành công ${successCount} hồ sơ!`);

      // Reset form
      setFullName('');
      setAppliedPosition('');
      setUploadingFiles([]);

      onSuccess();

    } catch (err: any) {
      console.error(err);
      alert('Có lỗi xảy ra trong quá trình xử lý');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="bg-white p-6 rounded-xl shadow-md">
      <h2 className="text-2xl font-semibold mb-6">Thêm ứng viên mới</h2>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium mb-1">Họ và tên</label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Vị trí ứng tuyển</label>
          <input
            type="text"
            value={appliedPosition}
            onChange={(e) => setAppliedPosition(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-lg focus:outline-none focus:border-blue-500"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">
            Upload CV (Tối đa {MAX_FILES} file)
          </label>
          <input
            type="file"
            multiple
            accept=".pdf,.doc,.docx"
            onChange={handleFilesSelect}
            className="w-full text-sm text-gray-500 file:mr-4 file:py-3 file:px-6 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
          />
        </div>

        {/* Hiển thị tiến độ */}
        {uploadingFiles.length > 0 && (
          <div className="space-y-3 mt-4">
            {uploadingFiles.map((item, idx) => (
              <div key={idx} className="bg-gray-50 p-3 rounded-lg">
                <div className="flex justify-between text-sm mb-1">
                  <span className="truncate">{item.file.name}</span>
                  <span>{item.progress}%</span>
                </div>
                <div className="h-2 bg-gray-200 rounded overflow-hidden">
                  <div
                    className={`h-full transition-all ${
                      item.status === 'success' ? 'bg-green-500' : 
                      item.status === 'error' ? 'bg-red-500' : 'bg-blue-600'
                    }`}
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
                {item.error && <p className="text-red-500 text-xs mt-1">{item.error}</p>}
              </div>
            ))}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting || uploadingFiles.length === 0}
          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-medium py-3.5 rounded-lg disabled:opacity-50"
        >
          {isSubmitting ? 'Đang xử lý...' : `Thêm ${uploadingFiles.length} hồ sơ`}
        </button>
      </form>
    </div>
  );
}