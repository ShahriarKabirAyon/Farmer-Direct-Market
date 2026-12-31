import React, { useEffect, useState } from "react";
import API from "../services/api";
import { useAuth } from "../context/AuthContext";
 
const Compare = () => {
  const [products, setProducts] = useState([]);
  const [message, setMessage] = useState("");
  const { user } = useAuth();
  const isCustomer = user?.role === "customer";
 
  const fetchCompare = async () => {
    try {
      const res = await API.get("/compare/my");
      setProducts(res.data);
    } catch (err) {
      console.error("Compare fetch error:", err);
      setMessage("Failed to load compare list.");
    }
  };
 
  const removeItem = async (productId) => {
    try {
      setMessage("");
      await API.post("/compare/remove", { productId });
      fetchCompare();
    } catch (err) {
      console.error("Compare remove error:", err);
      setMessage("Failed to remove product.");
    }
  };
 
  useEffect(() => {
    if (isCustomer) {
      fetchCompare();
    }
  }, [isCustomer]);
 
  if (!isCustomer) {
    return <p style={{ padding: "20px" }}>Please login as a customer to compare products.</p>;
  }
 
  return (
    <div style={{ padding: "20px" }}>
      <h2>Compare Products</h2>
 
      {message && <div className="error-box">{message}</div>}
 
      {products.length === 0 ? (
        <p>No products to compare</p>
      ) : (
        <table border="1" cellPadding="10">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price</th>
              <th>Discount</th>
              <th>Final Price</th>
              <th>Action</th>
            </tr>
          </thead>
 
          <tbody>
            {products.map((p) => (
              <tr key={p._id}>
                <td>{p.name}</td>
                <td>৳ {p.price}</td>
                <td>{p.discount}%</td>
                <td>৳ {p.finalPrice}</td>
                <td>
                  <button type="button" onClick={() => removeItem(p._id)}>
                    Remove
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};
 
export default Compare;
 