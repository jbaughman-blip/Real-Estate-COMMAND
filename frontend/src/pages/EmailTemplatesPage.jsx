import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import axios from "axios";
import {
  FileText, Plus, Trash2, Edit2, Check, X, Mail,
  RefreshCw, AlertTriangle, Eye, Copy, Save, Tag
} from "lucide-react";
import { toast } from "sonner";

const API = process.env.REACT_APP_BACKEND_URL + "/api";

const EmailTemplatesPage = ({ currentUser }) => {
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [activeCategory, setActiveCategory] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showModal, setShowModal] = useState(null); // 'create', 'edit', 'preview'
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    category: "custom",
    subject: "",
    body: "",
    variables: []
  });

  const isAdmin = currentUser?.role === "admin" || currentUser?.name === "Joey";

  // Fetch templates and categories
  const fetchData = useCallback(async () => {
    try {
      const [templatesRes, categoriesRes] = await Promise.all([
        axios.get(`${API}/email-templates/`),
        axios.get(`${API}/email-templates/categories`)
      ]);
      setTemplates(templatesRes.data.templates || []);
      setCategories(categoriesRes.data.categories || []);
    } catch (e) {
      console.error("Error fetching templates:", e);
      toast.error("Failed to load templates");
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Filter templates by category
  const filteredTemplates = activeCategory
    ? templates.filter(t => t.category === activeCategory)
    : templates;

  // Open edit modal
  const openEditModal = (template) => {
    setSelectedTemplate(template);
    setFormData({
      name: template.name,
      category: template.category,
      subject: template.subject,
      body: template.body,
      variables: template.variables || []
    });
    setShowModal("edit");
  };

  // Open create modal
  const openCreateModal = () => {
    setSelectedTemplate(null);
    setFormData({
      name: "",
      category: "custom",
      subject: "",
      body: "",
      variables: []
    });
    setShowModal("create");
  };

  // Preview template
  const previewTemplate = (template) => {
    setSelectedTemplate(template);
    setShowModal("preview");
  };

  // Copy template
  const copyTemplate = (template) => {
    setFormData({
      name: `${template.name} (Copy)`,
      category: "custom",
      subject: template.subject,
      body: template.body,
      variables: template.variables || []
    });
    setSelectedTemplate(null);
    setShowModal("create");
  };

  // Save template
  const saveTemplate = async () => {
    if (!formData.name.trim() || !formData.subject.trim() || !formData.body.trim()) {
      toast.error("Please fill in all required fields");
      return;
    }

    // Extract variables from the body
    const variableRegex = /\{(\w+)\}/g;
    const matches = [...formData.body.matchAll(variableRegex), ...formData.subject.matchAll(variableRegex)];
    const variables = [...new Set(matches.map(m => m[1]))];

    try {
      if (showModal === "create") {
        await axios.post(`${API}/email-templates/`, {
          ...formData,
          variables
        });
        toast.success("Template created successfully");
      } else {
        await axios.put(`${API}/email-templates/${selectedTemplate.id}`, {
          ...formData,
          variables
        });
        toast.success("Template updated successfully");
      }
      setShowModal(null);
      fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to save template");
    }
  };

  // Delete template
  const deleteTemplate = async (templateId) => {
    if (!confirm("Delete this template? Default templates will revert to original.")) return;

    try {
      await axios.delete(`${API}/email-templates/${templateId}`);
      toast.success("Template deleted");
      fetchData();
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to delete template");
    }
  };

  // Get category color
  const getCategoryColor = (category) => {
    switch (category) {
      case "sales": return "bg-blue-500/20 text-blue-400 border-blue-500/30";
      case "scheduling": return "bg-green-500/20 text-green-400 border-green-500/30";
      case "insurance": return "bg-purple-500/20 text-purple-400 border-purple-500/30";
      case "post_sale": return "bg-yellow-500/20 text-yellow-400 border-yellow-500/30";
      default: return "bg-zinc-700 text-zinc-300 border-zinc-600";
    }
  };

  if (isLoading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[400px]">
        <RefreshCw className="w-10 h-10 text-firestone-orange animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 space-y-6" data-testid="email-templates-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-heading text-2xl md:text-3xl font-bold flex items-center gap-3">
            <FileText className="w-8 h-8 text-firestone-orange" />
            Email Templates
          </h1>
          <p className="text-zinc-500 text-sm mt-1">Manage templates for common communications</p>
        </div>
        {isAdmin && (
          <button
            onClick={openCreateModal}
            className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium text-sm"
            data-testid="create-template-btn"
          >
            <Plus className="w-4 h-4" />
            New Template
          </button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setActiveCategory(null)}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
            activeCategory === null
              ? "bg-firestone-orange text-white"
              : "bg-zinc-800 text-zinc-400 hover:text-white"
          }`}
        >
          All ({templates.length})
        </button>
        {categories.map(cat => {
          const count = templates.filter(t => t.category === cat.id).length;
          return (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeCategory === cat.id
                  ? "bg-firestone-orange text-white"
                  : "bg-zinc-800 text-zinc-400 hover:text-white"
              }`}
            >
              {cat.name} ({count})
            </button>
          );
        })}
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTemplates.map(template => (
          <motion.div
            key={template.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="glass-card rounded-xl p-4 flex flex-col"
            data-testid={`template-card-${template.id}`}
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold truncate">{template.name}</h3>
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs mt-1 border ${getCategoryColor(template.category)}`}>
                  <Tag className="w-3 h-3" />
                  {template.category?.replace("_", " ")}
                </span>
              </div>
              {template.is_default && (
                <span className="px-2 py-0.5 bg-zinc-700 text-zinc-400 rounded text-xs">
                  Default
                </span>
              )}
            </div>
            
            <p className="text-sm text-zinc-400 mb-2 truncate">
              <strong>Subject:</strong> {template.subject}
            </p>
            
            <p className="text-xs text-zinc-500 line-clamp-3 flex-1">
              {template.body?.substring(0, 150)}...
            </p>
            
            {template.variables?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-3">
                {template.variables.slice(0, 4).map(v => (
                  <span key={v} className="px-1.5 py-0.5 bg-zinc-800 rounded text-xs text-zinc-500">
                    {`{${v}}`}
                  </span>
                ))}
                {template.variables.length > 4 && (
                  <span className="px-1.5 py-0.5 text-xs text-zinc-600">
                    +{template.variables.length - 4} more
                  </span>
                )}
              </div>
            )}
            
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-zinc-800">
              <button
                onClick={() => previewTemplate(template)}
                className="flex-1 flex items-center justify-center gap-1 px-3 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm transition-colors"
              >
                <Eye className="w-4 h-4" />
                Preview
              </button>
              <button
                onClick={() => copyTemplate(template)}
                className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                title="Copy"
              >
                <Copy className="w-4 h-4" />
              </button>
              {isAdmin && (
                <>
                  <button
                    onClick={() => openEditModal(template)}
                    className="p-2 hover:bg-zinc-800 rounded-lg text-zinc-400"
                    title="Edit"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  {!template.is_default && (
                    <button
                      onClick={() => deleteTemplate(template.id)}
                      className="p-2 hover:bg-red-500/20 rounded-lg text-red-400"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          </motion.div>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-12">
          <FileText className="w-12 h-12 text-zinc-700 mx-auto mb-3" />
          <p className="text-zinc-500">No templates in this category</p>
        </div>
      )}

      {/* Create/Edit Modal */}
      <AnimatePresence>
        {(showModal === "create" || showModal === "edit") && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col"
              data-testid="template-modal"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <h3 className="font-semibold">
                  {showModal === "create" ? "Create Template" : "Edit Template"}
                </h3>
                <button
                  onClick={() => setShowModal(null)}
                  className="p-1 hover:bg-zinc-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs text-zinc-500 block mb-2">Template Name *</label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                      placeholder="e.g., Quote Follow-Up"
                      data-testid="template-name-input"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 block mb-2">Category</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    >
                      {categories.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Subject Line *</label>
                  <input
                    type="text"
                    value={formData.subject}
                    onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none"
                    placeholder="e.g., Following Up on Your Roofing Quote - {customer_name}"
                    data-testid="template-subject-input"
                  />
                </div>

                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Email Body *</label>
                  <textarea
                    value={formData.body}
                    onChange={(e) => setFormData({ ...formData, body: e.target.value })}
                    rows={12}
                    className="w-full px-4 py-2 bg-zinc-900/50 border border-zinc-800 rounded-lg focus:border-firestone-orange focus:outline-none resize-none font-mono text-sm"
                    placeholder="Write your template here. Use {variable_name} for placeholders."
                    data-testid="template-body-input"
                  />
                </div>

                <div className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-zinc-300">
                    <span className="font-medium">Variables:</span> Use placeholders like{" "}
                    <code className="px-1 py-0.5 bg-zinc-800 rounded">{"{customer_name}"}</code>,{" "}
                    <code className="px-1 py-0.5 bg-zinc-800 rounded">{"{rep_name}"}</code>,{" "}
                    <code className="px-1 py-0.5 bg-zinc-800 rounded">{"{estimate_amount}"}</code>{" "}
                    that will be replaced when composing an email.
                  </div>
                </div>
              </div>
              
              <div className="flex justify-end gap-3 p-4 border-t border-zinc-800">
                <button
                  onClick={() => setShowModal(null)}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={saveTemplate}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-firestone-orange to-firestone-amber text-white rounded-lg font-medium"
                  data-testid="save-template-btn"
                >
                  <Save className="w-4 h-4" />
                  Save Template
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Preview Modal */}
      <AnimatePresence>
        {showModal === "preview" && selectedTemplate && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="glass-card rounded-2xl w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col"
            >
              <div className="flex items-center justify-between p-4 border-b border-zinc-800">
                <div>
                  <h3 className="font-semibold">{selectedTemplate.name}</h3>
                  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs mt-1 border ${getCategoryColor(selectedTemplate.category)}`}>
                    {selectedTemplate.category?.replace("_", " ")}
                  </span>
                </div>
                <button
                  onClick={() => setShowModal(null)}
                  className="p-1 hover:bg-zinc-800 rounded"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              
              <div className="flex-1 overflow-y-auto p-4">
                <div className="mb-4 pb-4 border-b border-zinc-800">
                  <label className="text-xs text-zinc-500 block mb-1">Subject</label>
                  <p className="font-medium">{selectedTemplate.subject}</p>
                </div>
                
                <div>
                  <label className="text-xs text-zinc-500 block mb-2">Body</label>
                  <div className="p-4 bg-zinc-900 rounded-lg font-mono text-sm whitespace-pre-wrap">
                    {selectedTemplate.body}
                  </div>
                </div>
                
                {selectedTemplate.variables?.length > 0 && (
                  <div className="mt-4">
                    <label className="text-xs text-zinc-500 block mb-2">Variables Used</label>
                    <div className="flex flex-wrap gap-2">
                      {selectedTemplate.variables.map(v => (
                        <span key={v} className="px-2 py-1 bg-zinc-800 rounded text-sm text-zinc-400">
                          {`{${v}}`}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              
              <div className="flex justify-end gap-3 p-4 border-t border-zinc-800">
                <button
                  onClick={() => copyTemplate(selectedTemplate)}
                  className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg"
                >
                  <Copy className="w-4 h-4" />
                  Copy & Customize
                </button>
                <button
                  onClick={() => setShowModal(null)}
                  className="px-4 py-2 text-zinc-400 hover:text-white"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EmailTemplatesPage;
