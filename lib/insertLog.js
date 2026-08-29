import supabase from "./supabase.js";
const insertLog = async ({ userId, type, message, ref }) => {
  const { error } = await supabase.from("logs").insert([
    {
      user_id: userId,
      type,
      message,
      ref,
    },
  ]);
  if (error) {
    console.error("failed_to_insert_log:", error.message);
    return { error };
  }
  return { error: null };
};
export { insertLog };
