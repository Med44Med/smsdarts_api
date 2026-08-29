import supabase from "../../lib/supabase.js";

const deleteAccount = async (req, res) => {
  const { id } = req.body;
  if (!id) {
    res.status(400).json({ success: false, error: "Missing user ID" });
    return;
  }
  const { error } = await supabase.auth.admin.deleteUser(id);
  if (error) {
    res.status(500).json({ success: false, error: error.message });
    return;
  }
  res.json({ success: true, message: "Account deleted successfully" });
};
export default deleteAccount;
