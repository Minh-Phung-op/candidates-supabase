import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { cursor, limit = 2, searchTerm = '', statusFilter = '', positionFilter = '' } = await req.json();

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    let query = supabaseAdmin
      .from('candidates')
      .select('*', { count: 'exact' })
      .order('created_at', { ascending: false });

    if (cursor) {
      query = query.lt('created_at', cursor);
    }
    if (searchTerm) {
      const term = `%${searchTerm}%`;
      query = query.or(`full_name.ilike.${term},applied_position.ilike.${term}`);
    }
    if (statusFilter) query = query.eq('status', statusFilter);
    if (positionFilter) query = query.eq('applied_position', positionFilter);

    const { data, error, count } = await query.limit(limit);

    if (error) throw error;

    const hasMore = data.length === limit;           // Quan trọng
    const nextCursor = data.length > 0 ? data[data.length - 1].created_at : null;

    return new Response(
      JSON.stringify({
        success: true,
        data: data || [],
        nextCursor,
        hasMore,
        total: count
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (err: any) {
    console.error(err);
    return new Response(
      JSON.stringify({ success: false, error: err.message }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});