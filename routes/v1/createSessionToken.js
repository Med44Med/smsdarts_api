import jwt from "jsonwebtoken";
const createSessionToken = (req, res) => {
  const { id } = req.body;
  if (!id) {
    return res.status(400).json({ error: "ID is required" });
  }
  const token = jwt.sign({ id }, process.env.JWT_SECRET);
  res
    .status(200)
    .cookie("session_id", token, {
      httpOnly: true,
      secure: false,
      sameSite: "lax",
    })
    .json({ success: true });
};
export default createSessionToken;
