import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    // ==================== 1. Tổng số ứng viên ====================
    const { count: totalCandidates, error: countError } = await supabaseAdmin
      .from('candidates')
      .select('*', { count: 'exact', head: true });

    if (countError) throw countError;

    // ==================== 2. Tỷ lệ từng trạng thái ====================
    const { data: statusData } = await supabaseAdmin
      .from('candidates')
      .select('status');

    const statusCount: any = {};
    statusData?.forEach((item: any) => {
      const status = item.status || 'New';
      statusCount[status] = (statusCount[status] || 0) + 1;
    });

    const statusDistribution = Object.entries(statusCount).map(([status, count]) => ({
      status,
      count,
      percentage: totalCandidates 
        ? Math.round(((count as number) / totalCandidates) * 100) 
        : 0
    }));

    // ==================== 3. Top 3 vị trí ====================
    const { data: positionData } = await supabaseAdmin
      .from('candidates')
      .select('applied_position');

    const positionCount: any = {};
    positionData?.forEach((item: any) => {
      const pos = item.applied_position;
      positionCount[pos] = (positionCount[pos] || 0) + 1;
    });

    const topPositions = Object.entries(positionCount)
      .sort((a: any, b: any) => b[1] - a[1])
      .slice(0, 3)
      .map(([position, count]) => ({ position, count }));

    // ==================== 4. Ứng viên mới nhất trong 7 ngày ====================
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const { data: recentCandidates } = await supabaseAdmin
      .from('candidates')
      .select('id, full_name, applied_position, status, created_at, resume_url')
      .gte('created_at', sevenDaysAgo.toISOString())
      .order('created_at', { ascending: false })
      .limit(5);

    return new Response(
      JSON.stringify({
        success: true,
        totalCandidates: totalCandidates || 0,
        statusDistribution,
        topPositions,
        recentCandidates: recentCandidates || [],
        lastUpdated: new Date().toISOString()
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200 
      }
    );

  } catch (err: any) {
    console.error("Analytics Error:", err);
    return new Response(
      JSON.stringify({ 
        success: false,
        error: err.message || 'Lỗi khi lấy dữ liệu analytics' 
      }),
      { 
        status: 400, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});