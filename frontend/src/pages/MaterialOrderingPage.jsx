import { useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import { toast } from "sonner";
import {
  ShoppingCart, Package, Search, Filter, Plus, Minus, Truck,
  Clock, CheckCircle, X, ChevronDown, Building2, RefreshCw
} from "lucide-react";

const MaterialOrderingPage = ({ currentUser, API }) => {
  const [catalog, setCatalog] = useState([]);
  const [orders, setOrders] = useState([]);
  const [cart, setCart] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("catalog");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [showCheckout, setShowCheckout] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");

  const fetchData = useCallback(async () => {
    try {
      const [catalogRes, ordersRes] = await Promise.all([
        axios.get(`${API}/materials/catalog`),
        axios.get(`${API}/materials/orders?rep_id=${currentUser.id}`)
      ]);
      setCatalog(catalogRes.data.products || []);
      setOrders(ordersRes.data || []);
    } catch (e) {
      console.error("Error fetching data:", e);
    }
    setIsLoading(false);
  }, [API, currentUser.id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addToCart = (product) => {
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
      setCart(cart.map(item => 
        item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item
      ));
    } else {
      setCart([...cart, { ...product, quantity: 1 }]);
    }
    toast.success(`Added ${product.name} to cart`);
  };

  const updateQuantity = (productId, delta) => {
    setCart(cart.map(item => {
      if (item.id === productId) {
        const newQty = item.quantity + delta;
        return newQty > 0 ? { ...item, quantity: newQty } : item;
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (productId) => {
    setCart(cart.filter(item => item.id !== productId));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const cartTax = cartTotal * 0.0725;

  const placeOrder = async () => {
    if (cart.length === 0) {
      toast.error("Cart is empty");
      return;
    }

    // Group by supplier
    const suppliers = [...new Set(cart.map(item => item.supplier))];
    
    try {
      for (const supplier of suppliers) {
        const supplierItems = cart.filter(item => item.supplier === supplier);
        await axios.post(`${API}/materials/orders`, {
          rep_id: currentUser.id,
          supplier: supplier,
          items: supplierItems.map(item => ({
            id: item.id,
            name: item.name,
            sku: item.sku,
            quantity: item.quantity,
            price: item.price,
            unit: item.unit
          })),
          delivery_address: deliveryAddress,
          notes: notes
        });
      }
      
      toast.success("Order(s) placed successfully!");
      setCart([]);
      setShowCheckout(false);
      setDeliveryAddress("");
      setNotes("");
      fetchData();
      setActiveTab("orders");
    } catch (e) {
      toast.error("Failed to place order");
    }
  };

  const filteredCatalog = catalog.filter(product => {
    const matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         product.sku.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSupplier = !selectedSupplier || product.supplier === selectedSupplier;
    const matchesCategory = !selectedCategory || product.category === selectedCategory;
    return matchesSearch && matchesSupplier && matchesCategory;
  });

  const categories = [...new Set(catalog.map(p => p.category))];

  const getStatusColor = (status) => {
    switch (status) {
      case "pending": return "bg-yellow-500/20 text-yellow-400";
      case "confirmed": return "bg-blue-500/20 text-blue-400";
      case "shipped": return "bg-purple-500/20 text-purple-400";
      case "delivered": return "bg-green-500/20 text-green-400";
      case "cancelled": return "bg-red-500/20 text-red-400";
      default: return "bg-zinc-500/20 text-zinc-400";
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <div className="w-10 h-10 border-4 border-firestone-orange/30 border-t-firestone-orange rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="material-ordering-page">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <ShoppingCart className="w-8 h-8 text-firestone-orange" />
            Material Ordering
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Order from ABC Supply & SRS Distribution</p>
        </div>
        <div className="flex items-center gap-3">
          {cart.length > 0 && (
            <button
              onClick={() => setShowCheckout(true)}
              className="flex items-center gap-2 px-4 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
            >
              <ShoppingCart className="w-4 h-4" />
              Cart ({cart.length}) - ${cartTotal.toFixed(2)}
            </button>
          )}
          <button onClick={fetchData} className="p-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg">
            <RefreshCw className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-800 pb-2">
        <button
          onClick={() => setActiveTab("catalog")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "catalog" ? "bg-firestone-orange text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Package className="w-4 h-4 inline mr-2" />
          Catalog
        </button>
        <button
          onClick={() => setActiveTab("orders")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === "orders" ? "bg-firestone-orange text-white" : "text-zinc-400 hover:text-white"
          }`}
        >
          <Truck className="w-4 h-4 inline mr-2" />
          My Orders ({orders.length})
        </button>
      </div>

      {activeTab === "catalog" && (
        <>
          {/* Filters */}
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px]">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input
                  type="text"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
                />
              </div>
            </div>
            <select
              value={selectedSupplier}
              onChange={(e) => setSelectedSupplier(e.target.value)}
              className="px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
            >
              <option value="">All Suppliers</option>
              <option value="ABC Supply">ABC Supply</option>
              <option value="SRS Distribution">SRS Distribution</option>
            </select>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg text-sm"
            >
              <option value="">All Categories</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>

          {/* Product Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredCatalog.map(product => (
              <motion.div
                key={product.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-xl p-4 hover:border-firestone-orange/30 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-12 h-12 rounded-lg bg-zinc-800 flex items-center justify-center">
                    <Package className="w-6 h-6 text-firestone-orange" />
                  </div>
                  <span className={`text-xs px-2 py-1 rounded ${
                    product.supplier === "ABC Supply" ? "bg-blue-500/20 text-blue-400" : "bg-green-500/20 text-green-400"
                  }`}>
                    {product.supplier === "ABC Supply" ? "ABC" : "SRS"}
                  </span>
                </div>
                <h3 className="font-semibold text-sm mb-1">{product.name}</h3>
                <p className="text-xs text-zinc-500 mb-2">SKU: {product.sku}</p>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-heading text-lg font-bold text-firestone-orange">${product.price.toFixed(2)}</p>
                    <p className="text-xs text-zinc-500">per {product.unit}</p>
                  </div>
                  <button
                    onClick={() => addToCart(product)}
                    className="p-2 bg-firestone-orange/20 hover:bg-firestone-orange/30 text-firestone-orange rounded-lg"
                  >
                    <Plus className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            ))}
          </div>
        </>
      )}

      {activeTab === "orders" && (
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="glass-card rounded-xl p-12 text-center">
              <Truck className="w-12 h-12 text-zinc-700 mx-auto mb-4" />
              <h3 className="font-heading text-lg font-semibold mb-2">No Orders Yet</h3>
              <p className="text-zinc-500 text-sm">Browse the catalog and place your first order</p>
            </div>
          ) : (
            orders.map(order => (
              <motion.div
                key={order.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="glass-card rounded-xl p-4"
              >
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <p className="font-heading font-semibold">{order.order_number}</p>
                    <div className="flex items-center gap-2 text-sm text-zinc-400">
                      <Building2 className="w-4 h-4" />
                      {order.supplier}
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(order.status)}`}>
                    {order.status}
                  </span>
                </div>
                <div className="space-y-1 mb-3">
                  {order.items?.slice(0, 3).map((item, i) => (
                    <p key={i} className="text-sm text-zinc-400">
                      {item.quantity}x {item.name}
                    </p>
                  ))}
                  {order.items?.length > 3 && (
                    <p className="text-xs text-zinc-500">+{order.items.length - 3} more items</p>
                  )}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-zinc-800">
                  <p className="text-xs text-zinc-500">{new Date(order.created_at).toLocaleDateString()}</p>
                  <p className="font-heading font-bold">${order.total?.toFixed(2)}</p>
                </div>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Checkout Modal */}
      {showCheckout && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto glass-card rounded-xl"
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 className="font-heading font-semibold">Checkout</h2>
              <button onClick={() => setShowCheckout(false)} className="p-2 hover:bg-zinc-800 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-4">
              {/* Cart Items */}
              <div className="space-y-2">
                {cart.map(item => (
                  <div key={item.id} className="flex items-center justify-between p-3 bg-zinc-900/50 rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium text-sm">{item.name}</p>
                      <p className="text-xs text-zinc-500">${item.price.toFixed(2)} / {item.unit}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button onClick={() => updateQuantity(item.id, -1)} className="p-1 hover:bg-zinc-800 rounded">
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-8 text-center">{item.quantity}</span>
                      <button onClick={() => updateQuantity(item.id, 1)} className="p-1 hover:bg-zinc-800 rounded">
                        <Plus className="w-4 h-4" />
                      </button>
                      <button onClick={() => removeFromCart(item.id)} className="p-1 hover:bg-red-500/20 text-red-400 rounded ml-2">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Delivery Address */}
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Delivery Address</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Job site address..."
                  className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm text-zinc-400 mb-1">Notes</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Special instructions..."
                  rows={2}
                  className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg resize-none"
                />
              </div>

              {/* Totals */}
              <div className="bg-zinc-900/50 rounded-lg p-4 space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Subtotal</span>
                  <span>${cartTotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-zinc-400">Tax (7.25%)</span>
                  <span>${cartTax.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-heading font-bold text-lg border-t border-zinc-800 pt-2">
                  <span>Total</span>
                  <span className="text-firestone-orange">${(cartTotal + cartTax).toFixed(2)}</span>
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-3">
                <button
                  onClick={() => setShowCheckout(false)}
                  className="flex-1 py-3 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Continue Shopping
                </button>
                <button
                  onClick={placeOrder}
                  className="flex-1 py-3 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
                >
                  Place Order
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
};

export default MaterialOrderingPage;
