import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Users, Phone, Mail, MapPin, Search, Plus, Edit2, Trash2, X,
  Building, Shield, Truck, Briefcase, Star, Check
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL;

// Contact categories
const CONTACT_CATEGORIES = [
  { id: "adjuster", label: "Insurance Adjusters", icon: Shield, color: "from-blue-500 to-cyan-600" },
  { id: "supplier", label: "Suppliers", icon: Truck, color: "from-green-500 to-emerald-600" },
  { id: "vendor", label: "Vendors", icon: Building, color: "from-purple-500 to-violet-600" },
  { id: "subcontractor", label: "Subcontractors", icon: Briefcase, color: "from-yellow-500 to-amber-600" },
  { id: "other", label: "Other", icon: Users, color: "from-zinc-500 to-zinc-600" },
];

const ContactsPage = ({ currentUser }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [contacts, setContacts] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [activeCategory, setActiveCategory] = useState("all");
  const [formData, setFormData] = useState({
    name: "",
    company: "",
    category: "adjuster",
    phone: "",
    email: "",
    notes: "",
    isFavorite: false,
  });

  // Load contacts from localStorage for demo
  useEffect(() => {
    const savedContacts = localStorage.getItem("firestone_business_contacts");
    if (savedContacts) {
      setContacts(JSON.parse(savedContacts));
    } else {
      // Sample contacts
      const sampleContacts = [
        {
          id: "1",
          name: "Mike Thompson",
          company: "State Farm Insurance",
          category: "adjuster",
          phone: "(330) 555-0101",
          email: "mike.thompson@statefarm.com",
          notes: "Great to work with, responds quickly",
          isFavorite: true,
        },
        {
          id: "2",
          name: "Sarah Johnson",
          company: "ABC Roofing Supply",
          category: "supplier",
          phone: "(330) 555-0202",
          email: "sarah@abcsupply.com",
          notes: "Best prices on GAF products",
          isFavorite: true,
        },
        {
          id: "3",
          name: "Tom Wilson",
          company: "Wilson Gutters",
          category: "subcontractor",
          phone: "(330) 555-0303",
          email: "tom@wilsongutters.com",
          notes: "Reliable gutter installer",
          isFavorite: false,
        },
        {
          id: "4",
          name: "Lisa Davis",
          company: "Allstate Insurance",
          category: "adjuster",
          phone: "(330) 555-0404",
          email: "lisa.davis@allstate.com",
          notes: "Senior adjuster, handles large claims",
          isFavorite: false,
        },
      ];
      setContacts(sampleContacts);
      localStorage.setItem("firestone_business_contacts", JSON.stringify(sampleContacts));
    }
  }, []);

  // Save contacts
  const saveContacts = (newContacts) => {
    setContacts(newContacts);
    localStorage.setItem("firestone_business_contacts", JSON.stringify(newContacts));
  };

  // Filter contacts
  const filteredContacts = contacts.filter(contact => {
    const matchesSearch = 
      contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.company.toLowerCase().includes(searchTerm.toLowerCase()) ||
      contact.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = activeCategory === "all" || contact.category === activeCategory;
    return matchesSearch && matchesCategory;
  });

  // Sort: favorites first
  const sortedContacts = [...filteredContacts].sort((a, b) => {
    if (a.isFavorite && !b.isFavorite) return -1;
    if (!a.isFavorite && b.isFavorite) return 1;
    return a.name.localeCompare(b.name);
  });

  // Handle submit
  const handleSubmit = () => {
    if (!formData.name || !formData.company) {
      toast.error("Name and company are required");
      return;
    }

    if (editingContact) {
      const updated = contacts.map(c => 
        c.id === editingContact.id ? { ...c, ...formData } : c
      );
      saveContacts(updated);
      toast.success("Contact updated!");
    } else {
      const newContact = {
        id: Date.now().toString(),
        ...formData,
      };
      saveContacts([...contacts, newContact]);
      toast.success("Contact added!");
    }

    setShowAddModal(false);
    setEditingContact(null);
    resetForm();
  };

  // Delete contact
  const handleDelete = (contactId) => {
    if (!window.confirm("Delete this contact?")) return;
    const updated = contacts.filter(c => c.id !== contactId);
    saveContacts(updated);
    toast.success("Contact deleted");
  };

  // Toggle favorite
  const toggleFavorite = (contactId) => {
    const updated = contacts.map(c => 
      c.id === contactId ? { ...c, isFavorite: !c.isFavorite } : c
    );
    saveContacts(updated);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: "",
      company: "",
      category: "adjuster",
      phone: "",
      email: "",
      notes: "",
      isFavorite: false,
    });
  };

  // Open edit
  const openEdit = (contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      company: contact.company,
      category: contact.category,
      phone: contact.phone || "",
      email: contact.email || "",
      notes: contact.notes || "",
      isFavorite: contact.isFavorite || false,
    });
    setShowAddModal(true);
  };

  // Get category info
  const getCategoryInfo = (categoryId) => {
    return CONTACT_CATEGORIES.find(c => c.id === categoryId) || CONTACT_CATEGORIES[4];
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 p-4 lg:p-6" data-testid="contacts-page">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-600 flex items-center justify-center">
            <Users className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">Important Contacts</h1>
            <p className="text-sm text-zinc-500">Adjusters, suppliers, vendors & subcontractors</p>
          </div>
        </div>
        <button
          onClick={() => {
            resetForm();
            setEditingContact(null);
            setShowAddModal(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
          data-testid="add-contact-btn"
        >
          <Plus className="w-4 h-4" />
          Add Contact
        </button>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-zinc-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search contacts..."
            className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700 rounded-xl focus:border-firestone-orange focus:outline-none"
            data-testid="search-input"
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2 mb-6">
        <button
          onClick={() => setActiveCategory("all")}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeCategory === "all"
              ? "bg-firestone-orange text-white"
              : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
          }`}
        >
          All ({contacts.length})
        </button>
        {CONTACT_CATEGORIES.map(cat => {
          const count = contacts.filter(c => c.category === cat.id).length;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                activeCategory === cat.id
                  ? "bg-firestone-orange text-white"
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
              }`}
            >
              <cat.icon className="w-4 h-4" />
              {cat.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Contacts Grid */}
      {sortedContacts.length > 0 ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sortedContacts.map((contact, index) => {
            const category = getCategoryInfo(contact.category);
            return (
              <motion.div
                key={contact.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
                className={`glass-card rounded-xl p-5 ${contact.isFavorite ? "border border-yellow-500/50" : ""}`}
              >
                {/* Header */}
                <div className="flex items-start gap-4 mb-4">
                  <div className={`w-12 h-12 rounded-full bg-gradient-to-br ${category.color} flex items-center justify-center text-white`}>
                    <category.icon className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="font-heading font-semibold truncate">{contact.name}</h3>
                      {contact.isFavorite && (
                        <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-sm text-zinc-400 truncate">{contact.company}</p>
                    <span className="text-xs text-zinc-500 capitalize">{category.label}</span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => toggleFavorite(contact.id)}
                      className={`p-1.5 rounded ${contact.isFavorite ? "text-yellow-400" : "text-zinc-500 hover:text-yellow-400"}`}
                    >
                      <Star className={`w-4 h-4 ${contact.isFavorite ? "fill-yellow-400" : ""}`} />
                    </button>
                    <button
                      onClick={() => openEdit(contact)}
                      className="p-1.5 hover:bg-zinc-700 rounded text-zinc-500"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(contact.id)}
                      className="p-1.5 hover:bg-red-500/20 rounded text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Contact Info */}
                <div className="space-y-2 mb-4">
                  {contact.phone && (
                    <a
                      href={`tel:${contact.phone}`}
                      className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white"
                    >
                      <Phone className="w-4 h-4 text-green-400" />
                      {contact.phone}
                    </a>
                  )}
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="flex items-center gap-2 text-sm text-zinc-400 hover:text-white truncate"
                    >
                      <Mail className="w-4 h-4 text-blue-400" />
                      {contact.email}
                    </a>
                  )}
                </div>

                {/* Notes */}
                {contact.notes && (
                  <p className="text-xs text-zinc-500 bg-zinc-800/50 rounded-lg p-2 line-clamp-2">
                    {contact.notes}
                  </p>
                )}

                {/* Quick Actions */}
                <div className="flex gap-2 mt-4">
                  <a
                    href={`tel:${contact.phone}`}
                    className="flex-1 flex items-center justify-center gap-2 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg text-sm"
                  >
                    <Phone className="w-4 h-4" />
                    Call
                  </a>
                  <a
                    href={`mailto:${contact.email}`}
                    className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg text-sm"
                  >
                    <Mail className="w-4 h-4" />
                    Email
                  </a>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="text-center py-16">
          <Users className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">No contacts found</h3>
          <p className="text-zinc-500 mb-4">Add your important business contacts</p>
          <button
            onClick={() => {
              resetForm();
              setShowAddModal(true);
            }}
            className="px-6 py-2 bg-firestone-orange hover:bg-firestone-orange/80 text-white rounded-lg font-medium"
          >
            Add Contact
          </button>
        </div>
      )}

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showAddModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4"
            onClick={() => setShowAddModal(false)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-zinc-900 rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-zinc-800 flex items-center justify-between">
                <h2 className="font-heading text-xl font-bold">
                  {editingContact ? "Edit Contact" : "Add New Contact"}
                </h2>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="p-2 hover:bg-zinc-800 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                {/* Name */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Contact Name *</label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="John Smith"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Company */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Company *</label>
                  <input
                    type="text"
                    value={formData.company}
                    onChange={(e) => setFormData({ ...formData, company: e.target.value })}
                    placeholder="State Farm Insurance"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Category */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-2">Category</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CONTACT_CATEGORIES.map(cat => (
                      <button
                        key={cat.id}
                        onClick={() => setFormData({ ...formData, category: cat.id })}
                        className={`flex items-center gap-2 p-3 rounded-lg border ${
                          formData.category === cat.id
                            ? "border-firestone-orange bg-firestone-orange/10"
                            : "border-zinc-700 hover:border-zinc-600"
                        }`}
                      >
                        <cat.icon className="w-4 h-4" />
                        <span className="text-sm">{cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Phone */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Phone</label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="(330) 555-0100"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Email */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Email</label>
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="contact@company.com"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none"
                  />
                </div>

                {/* Notes */}
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">Notes</label>
                  <textarea
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    rows={3}
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:border-firestone-orange focus:outline-none resize-none"
                    placeholder="Additional notes about this contact..."
                  />
                </div>

                {/* Favorite */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setFormData({ ...formData, isFavorite: !formData.isFavorite })}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg ${
                      formData.isFavorite
                        ? "bg-yellow-500/20 text-yellow-400"
                        : "bg-zinc-800 text-zinc-400"
                    }`}
                  >
                    <Star className={`w-4 h-4 ${formData.isFavorite ? "fill-yellow-400" : ""}`} />
                    Mark as Favorite
                  </button>
                </div>
              </div>

              <div className="p-6 border-t border-zinc-800 flex justify-end gap-3">
                <button
                  onClick={() => setShowAddModal(false)}
                  className="px-6 py-2.5 bg-zinc-800 hover:bg-zinc-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSubmit}
                  className="px-6 py-2.5 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                >
                  {editingContact ? "Update Contact" : "Add Contact"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default ContactsPage;
