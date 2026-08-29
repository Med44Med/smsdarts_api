import jwt from "jsonwebtoken";
const webSocketToken = (req, res) => {
  
  const { id, role } = req.body;
  if (!id || !role) {
    return res.status(400).json({ error: "Missing id or role" });
  }
  const token = jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: "1h",
  });
  
  res.json({ token });
};
export default webSocketToken;
