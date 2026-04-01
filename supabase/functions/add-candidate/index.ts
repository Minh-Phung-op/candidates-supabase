import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  console.log("=== EDGE FUNCTION ĐƯỢC GỌI ===");

  try {
    const body = await req.json();
    console.log("Body nhận được:", body);

    const { full_name, applied_position, status, resume_url } = body;

    // ==================== LẤY USER_ID TỪ JWT ====================
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      throw new Error('Missing Authorization header');
    }

    const token = authHeader.split(' ')[1];

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // Verify token để lấy user thật
    const { data: { user }, error: verifyError } = await supabaseAdmin.auth.getUser(token);

    if (verifyError || !user) {
      console.error("Verify token failed:", verifyError);
      throw new Error('Invalid or expired token');
    }

    const real_user_id = user.id;
    console.log("User ID từ JWT:", real_user_id);

    // Kiểm tra thông tin bắt buộc
    if (!full_name || !applied_position || !resume_url) {
      throw new Error(`Thiếu thông tin bắt buộc. Nhận được: ${JSON.stringify(body)}`);
    }

    console.log("Đang insert vào DB...");

    const { data, error } = await supabaseAdmin
      .from('candidates')
      .insert({
        user_id: real_user_id,                    // ← Dùng user_id từ JWT
        full_name: full_name.trim(),
        applied_position: applied_position.trim(),
        status: status || 'New',
        resume_url,
      })
      .select()
      .single();

    if (error) {
      console.error("Lỗi insert DB:", error);
      throw error;
    }

    console.log("Insert thành công:", data);

    return new Response(
      JSON.stringify({ 
        message: 'Thành công', 
        data 
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (err: any) {
    console.error("=== LỖI TRONG EDGE FUNCTION ===");
    console.error(err);

    return new Response(
      JSON.stringify({ 
        error: err.message || 'Lỗi không xác định',
      }),
      { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});