import supabase from "./supabase.js";

const getTokens = async (planId) => {
  const { data, error } = await supabase
    .from("plans")
    .select("tokens")
    .eq("id", planId)
    .single();
  if (error || !data || data?.tokens === 0) {
    console.error("failed_to_get_tokens:", error.message);
    return { tokens: 0, error };
  }
  return { tokens: data.tokens, error: null };
};

const decreaseTokens = async (planId, tokens) => {
  const { error } = await supabase
    .from("plans")
    .update({ tokens: tokens - 1 })
    .eq("id", planId);
  if (error) {
    console.error("failed_to_decrease_tokens:", error.message);
    return { error };
  }
  return { error: null };
};

export { getTokens, decreaseTokens };
