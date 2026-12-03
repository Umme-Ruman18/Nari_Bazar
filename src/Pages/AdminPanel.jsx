import React, { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import "./AdminPanel.css";
import api from "../services/api";

const STATUS_LABELS = {
  approved: "Approved",
  pending: "Pending",
  rejected: "Rejected",
  deleted: "Deleted by Admin",
};

const normalizeStatus = (status) =>
  String(status || "pending").trim().toLowerCase();


const sortCategoriesWithOthersLast = (items = []) => {
  return [...items].sort((a, b) => {
    const aName = String(a?.name || "").trim();
    const bName = String(b?.name || "").trim();

    const aIsOthers = aName.toLowerCase() === "others";
    const bIsOthers = bName.toLowerCase() === "others";

    if (aIsOthers && !bIsOthers) return 1;
    if (!aIsOthers && bIsOthers) return -1;

    return aName.localeCompare(bName, undefined, {
      sensitivity: "base",
    });
  });
};

const normalizeAvailabilityFlag = (value) => {
  if (typeof value === "string") {
    const normalizedValue = value.trim().toLowerCase();

    if (
      ["false", "0", "no", "off", "", "null", "undefined"].includes(
        normalizedValue
      )
    ) {
      return false;
    }

    if (["true", "1", "yes", "on"].includes(normalizedValue)) {
      return true;
    }
  }

  return value === true || value === 1;
};

const formatDate = (value) => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return String(value);
  }

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatPrice = (value) => {
  const price = Number(value);

  if (!Number.isFinite(price)) {
    return "₹0";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: price % 1 === 0 ? 0 : 2,
  }).format(price);
};

const isPdfUrl = (url) =>
  String(url || "")
    .split("?")[0]
    .toLowerCase()
    .endsWith(".pdf");

// Normalize certification data returned by the backend so the
// admin View modal can display uploaded registration certificates.
const getCertificationFiles = (provider) => {
  const candidates = [
    provider?.certifications,
    provider?.certification_files,
    provider?.certification_urls,
    provider?.certificates,
  ];

  for (const value of candidates) {
    if (Array.isArray(value)) {
      return value
        .map((item, index) => {
          if (typeof item === "string") {
            return {
              id: `cert-${index}`,
              url: item,
              name: `Certification ${index + 1}`,
            };
          }

          if (item && typeof item === "object") {
            const url =
              item.url ||
              item.file_url ||
              item.fileUrl ||
              item.certification_url ||
              item.document_url ||
              item.image_url;

            if (!url) return null;

            return {
              id: item.id ?? `cert-${index}`,
              url,
              name:
                item.name ||
                item.file_name ||
                item.filename ||
                `Certification ${index + 1}`,
            };
          }

          return null;
        })
        .filter(Boolean);
    }
  }

  return [];
};

const DetailItem = ({ label, children, wide = false }) => (
  <div className={`admin-detail-item${wide ? " wide" : ""}`}>
    <span>{label}</span>
    <strong>{children ?? "Not available"}</strong>
  </div>
);

const AdminPanelContent = () => {
  const [stats, setStats] = useState({
    totalProviders: 0,
    approvedProviders: 0,
    pendingProviders: 0,
    rejectedProviders: 0,
    totalCategories: 0,
  });

  const [providers, setProviders] = useState([]);
  const [deletedProviders, setDeletedProviders] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [newSubcategory, setNewSubcategory] = useState("");
  const [subcategoryCategoryId, setSubcategoryCategoryId] = useState("");

  const [selectedProvider, setSelectedProvider] = useState(null);

  const [showModal, setShowModal] = useState(false);

  const [detailsLoading, setDetailsLoading] = useState(false);

  const [detailsError, setDetailsError] = useState("");

  const [isEditing, setIsEditing] = useState(false);

  const [activePage, setActivePage] = useState("dashboard");

  const [searchTerm, setSearchTerm] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");

  const [processingProviderId, setProcessingProviderId] = useState(null);
  const [processingServiceId, setProcessingServiceId] = useState(null);

  const [deletingProviderId, setDeletingProviderId] = useState(null);

  const [editedService, setEditedService] = useState({
    full_name: "",
    phone: "",
    email: "",
    category_id: "",
    city: "",
    service_id: null,
    service_bio: "",
  });

  const [newCategory, setNewCategory] = useState("");

  const [editingCategoryId, setEditingCategoryId] = useState(null);

  const [editedCategoryName, setEditedCategoryName] = useState("");

  const [rejectionReason, setRejectionReason] = useState("");

  // Set when the admin arrives from a notification (header bell).
  const location = useLocation();
  const navigate = useNavigate();
  const handledNotificationKeyRef = useRef(null);
  const [highlightServiceId, setHighlightServiceId] = useState(null);

  const fetchStats = async () => {
    try {
      const response = await api.get("/admin/stats");

      const data = response.data || {};

      setStats({
        totalProviders: data.total_providers || 0,
        approvedProviders: data.approved_providers || 0,
        pendingProviders: data.pending_providers || 0,
        rejectedProviders: data.rejected_providers || 0,
        totalCategories: data.total_categories || 0,
      });
    } catch (error) {
      console.error("Error fetching admin statistics:", error);
    }
  };

 const fetchProviders = async () => {
  try {
    const response = await api.get("/admin/providers");

    const providerList = Array.isArray(response.data)
      ? response.data
      : [];

    const activeProviders = providerList.filter(
      (provider) => !provider.deletion_requested_at
    );

    const providersWithServiceStatus = await Promise.all(
      activeProviders.map(async (provider) => {
        try {
          const detailsResponse = await api.get(
            `/admin/providers/${provider.id}/details`
          );

          const services = Array.isArray(detailsResponse.data?.services)
            ? detailsResponse.data.services
            : [];

          const pendingServices = services.filter(
            (service) =>
              normalizeStatus(service.approval_status) === "pending"
          );

          return {
            ...provider,
            status: normalizeStatus(provider.status),
            services,
            pendingServices,
            pendingServiceCount: pendingServices.length,
          };
        } catch (error) {
          console.error(
            `Unable to fetch services for provider ${provider.id}:`,
            error
          );

          return {
            ...provider,
            status: normalizeStatus(provider.status),
            services: [],
            pendingServices: [],
            pendingServiceCount: 0,
          };
        }
      })
    );

    setProviders(providersWithServiceStatus);
  } catch (error) {
    console.error("Error fetching providers:", error);
  }
};

  const fetchDeletedProviders = async () => {
    try {
      const response = await api.get("/admin/providers/deleted");
      const deletedList = Array.isArray(response.data) ? response.data : [];
      setDeletedProviders(
        deletedList.map((provider) => ({
          ...provider,
          status: normalizeStatus(provider.status),
        }))
      );
    } catch (error) {
      console.error("Error fetching deleted providers:", error);
      setDeletedProviders([]);
    }
  };

  const fetchSubcategories = async () => {
    try {
      const response = await api.get("/subcategories/");
      setSubcategories(Array.isArray(response.data) ? response.data : []);
    } catch (error) {
      console.error("Error fetching subcategories:", error);
      setSubcategories([]);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get("/admin/categories");

      setCategories(
        sortCategoriesWithOthersLast(
          Array.isArray(response.data) ? response.data : []
        )
      );
    } catch (error) {
      console.error("Error fetching categories:", error);
    }
  };

  useEffect(() => {
  fetchStats();
  fetchProviders();
  fetchDeletedProviders();
  fetchCategories();
  fetchSubcategories();
}, []);
// Refresh subcategories whenever Categories page opens
useEffect(() => {
  if (activePage === "categories") {
    fetchSubcategories();
  }
}, [activePage]);

  const getCategoryName = (categoryId) => {
    const category = categories.find(
      (item) => Number(item.id) === Number(categoryId)
    );

    return category ? category.name : "Uncategorized";
  };

  const setEditValues = (provider) => {
    const providerServices = Array.isArray(provider?.services)
      ? provider.services
      : [];

    const primaryService =
      providerServices.find((service) =>
        String(service?.service_bio || "").trim()
      ) || providerServices[0];

    setEditedService({
      full_name: provider?.full_name || "",

      phone: provider?.phone || "",

      email: provider?.email || "",

      category_id: provider?.category_id || "",

      city: provider?.city || "",

      service_id: primaryService?.id || null,

      service_bio:
        primaryService?.service_bio ||
        provider?.service_description ||
        "",
    });
  };

  const openProviderDetails = async (provider) => {
    setSelectedProvider({
      ...provider,
      status: normalizeStatus(provider.status),
    });

    setEditValues(provider);

    setRejectionReason(
      provider.rejection_reason || ""
    );

    setIsEditing(false);

    setDetailsError("");

    setShowModal(true);

    setDetailsLoading(true);

    try {
      const response = await api.get(
        `/admin/providers/${provider.id}/details`
      );

      const details = response.data || provider;

      setSelectedProvider({
        ...details,

        status: normalizeStatus(details.status),

        services: Array.isArray(details.services)
          ? details.services
          : [],
      });

      setEditValues(details);

      setRejectionReason(
        details.rejection_reason || ""
      );
    } catch (error) {
      console.error(
        "Error loading complete provider details:",
        error
      );

      setDetailsError(
        error.response?.data?.detail ||
        "Unable to load service packages and photos."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeProviderDetails = () => {
    setShowModal(false);

    setHighlightServiceId(null);

    setSelectedProvider(null);

    setDetailsError("");

    setDetailsLoading(false);

    setIsEditing(false);

    setRejectionReason("");
  };

  // Header notification click: open that provider's details (and highlight
  // the new service if the notification is about a service).
  useEffect(() => {
    const target = location.state;
    const providerId = Number(target?.openProviderId);

    if (!providerId || handledNotificationKeyRef.current === location.key) {
      return;
    }
    handledNotificationKeyRef.current = location.key;

    setHighlightServiceId(
      target?.openServiceId ? Number(target.openServiceId) : null
    );
    openProviderDetails({ id: providerId });

    // Clear the navigation state so a page refresh does not reopen it.
    navigate(location.pathname, { replace: true, state: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  // Scroll the highlighted service into view once the details have loaded.
  useEffect(() => {
    if (!highlightServiceId || !showModal || detailsLoading) return undefined;

    // Line the service card up at the top of the popup. A second pass runs
    // after images have loaded, because they can shift the layout and leave
    // the first scroll slightly off.
    const scrollToService = () =>
      document
        .getElementById(`admin-service-${highlightServiceId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });

    const firstScroll = setTimeout(scrollToService, 120);
    const correctionScroll = setTimeout(scrollToService, 900);
    const clearTimer = setTimeout(() => setHighlightServiceId(null), 5000);

    return () => {
      clearTimeout(firstScroll);
      clearTimeout(correctionScroll);
      clearTimeout(clearTimer);
    };
  }, [highlightServiceId, showModal, detailsLoading]);

 const handleServiceApproval = async (
  providerId,
  serviceId,
  action
) => {
  if (!providerId || !serviceId) return;

  let rejectionPayload = {};

  if (action === "reject") {
    const reason = window.prompt(
      "Enter the reason for rejecting this service:"
    );

    if (reason === null) return;

    if (!reason.trim()) {
      alert("Rejection reason is required.");
      return;
    }

    rejectionPayload = {
      reason: reason.trim(),
    };
  }

  try {
    setProcessingServiceId(serviceId);

    await api.put(
      `/admin/providers/${providerId}/services/${serviceId}/${action}`,
      rejectionPayload
    );

    const detailsResponse = await api.get(
      `/admin/providers/${providerId}/details`
    );

    const updatedDetails = detailsResponse.data;

    setSelectedProvider((previous) =>
      previous?.id === providerId
        ? {
            ...updatedDetails,
            status: normalizeStatus(updatedDetails.status),
            services: Array.isArray(updatedDetails.services)
              ? updatedDetails.services
              : [],
          }
        : previous
    );

    await Promise.all([
      fetchProviders(),
      fetchStats(),
    ]);

    alert(
      action === "approve"
        ? "Service approved successfully."
        : "Service rejected successfully."
    );
  } catch (error) {
    console.error("Service approval error:", error);

    alert(
      error.response?.data?.detail ||
      "Unable to update service approval."
    );
  } finally {
    setProcessingServiceId(null);
  }
};

  const handleReject = async (
    providerId,
    reason
  ) => {
    const cleanReason = reason?.trim();

    if (!cleanReason) {
      alert(
        "Please enter a rejection reason."
      );

      return false;
    }

    try {
      setProcessingProviderId(providerId);

      await api.put(
        `/admin/providers/${providerId}/reject`,
        {
          reason: cleanReason,
        }
      );

      setSelectedProvider((previous) =>
        previous &&
          previous.id === providerId
          ? {
            ...previous,
            status: "rejected",
            rejection_reason: cleanReason,
          }
          : previous
      );

      await Promise.all([
        fetchProviders(),
        fetchStats(),
      ]);

      alert(
        "Provider rejected successfully."
      );

      return true;
    } catch (error) {
      console.error(
        "Error rejecting provider:",
        error.response?.data || error
      );

      alert(
        error.response?.data?.detail ||
        "Unable to reject provider."
      );

      return false;
    } finally {
      setProcessingProviderId(null);
    }
  };

  const handleTableReject = async (
    provider
  ) => {
    const reason = window.prompt(
      `Enter the rejection reason for ${provider.full_name ||
      "this provider"
      }:`
    );

    if (reason === null) {
      return;
    }

    await handleReject(
      provider.id,
      reason
    );
  };

  const handleDeleteProvider = async (provider) => {
    const confirmed = window.confirm(
      `Delete ${provider.full_name || "this provider"}?

The account will be hidden immediately and kept recoverable for 15 days. After that period, it can no longer be recovered.`
    );

    if (!confirmed) return;

    try {
      setDeletingProviderId(provider.id);

      const response = await api.delete(`/admin/providers/${provider.id}`);

      closeProviderDetails();

      await Promise.all([fetchProviders(), fetchDeletedProviders(), fetchStats()]);

      alert(
        `Provider account deleted. Recovery is available until ${formatDate(
          response.data?.permanent_delete_at
        )}.`
      );
    } catch (error) {
      console.error("Error deleting provider:", error.response?.data || error);
      alert(error.response?.data?.detail || "Unable to delete provider.");
    } finally {
      setDeletingProviderId(null);
    }
  };

  const handleRestoreProvider = async (provider) => {
    const confirmed = window.confirm(
      `Restore ${provider.full_name || "this provider"}?

The provider's services and public profile will become active again.`
    );

    if (!confirmed) return;

    try {
      setProcessingProviderId(provider.id);
      await api.put(`/admin/providers/${provider.id}/restore`);
      await Promise.all([fetchProviders(), fetchDeletedProviders(), fetchStats()]);
      if (selectedProvider?.id === provider.id) {
        await openProviderDetails({ ...provider, deletion_requested_at: null, permanent_delete_at: null });
      }
      alert("Provider account restored successfully.");
    } catch (error) {
      console.error("Error restoring provider:", error.response?.data || error);
      alert(error.response?.data?.detail || "Unable to restore provider.");
    } finally {
      setProcessingProviderId(null);
    }
  };

  const handlePermanentDeleteProvider = async (provider) => {
    const confirmed = window.confirm(
      `PERMANENTLY DELETE ${provider.full_name || "this provider"}?

This permanently removes the provider account and all related services, packages, portfolio data, reviews, enquiries, bookings and chat records. This cannot be undone.`
    );

    if (!confirmed) return;

    try {
      setDeletingProviderId(provider.id);
      await api.delete(`/admin/providers/${provider.id}/permanent`);
      closeProviderDetails();
      await Promise.all([fetchProviders(), fetchDeletedProviders(), fetchStats()]);
      alert("Provider account permanently deleted.");
    } catch (error) {
      console.error("Error permanently deleting provider:", error.response?.data || error);
      alert(error.response?.data?.detail || "Unable to permanently delete provider.");
    } finally {
      setDeletingProviderId(null);
    }
  };

  const handleSaveEdit = async () => {
    if (!selectedProvider) {
      return;
    }

    const cleanName =
      editedService.full_name.trim();

    const cleanPhone =
      editedService.phone
        .replace(/\s+/g, "")
        .trim();

    const cleanEmail =
      editedService.email
        .trim()
        .toLowerCase();

    const cleanCity =
      editedService.city.trim();

    if (!cleanName) {
      alert(
        "Please enter the provider name."
      );

      return;
    }

    if (
      !/^\d{10,15}$/.test(cleanPhone)
    ) {
      alert(
        "Phone number must contain 10 to 15 digits."
      );

      return;
    }

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(
        cleanEmail
      )
    ) {
      alert(
        "Please enter a valid email address."
      );

      return;
    }

    if (!cleanCity) {
      alert(
        "Please enter the provider city."
      );

      return;
    }

    try {
      const response =
        await api.put(
          `/admin/providers/${selectedProvider.id}`,
          {
            full_name: cleanName,

            phone: cleanPhone,

            email: cleanEmail,

            category_id:
              editedService.category_id
                ? Number(
                  editedService.category_id
                )
                : null,

            city: cleanCity,

            service_id:
              editedService.service_id,

            service_bio:
              editedService.service_bio.trim(),
          }
        );

      const updatedProvider =
        response.data?.provider ||
        response.data;

      setSelectedProvider({
        ...updatedProvider,

        status: normalizeStatus(
          updatedProvider?.status
        ),

        services: Array.isArray(
          updatedProvider?.services
        )
          ? updatedProvider.services
          : [],
      });

      setEditValues(
        updatedProvider
      );

      setIsEditing(false);

      localStorage.setItem(
        "provider_profile_updated_at",

        JSON.stringify({
          provider_id:
            selectedProvider.id,

          updated_at: Date.now(),
        })
      );

      window.dispatchEvent(
        new CustomEvent(
          "provider-profile-updated",
          {
            detail: {
              providerId:
                selectedProvider.id,
            },
          }
        )
      );

      await fetchProviders();

      alert(
        "Provider details updated successfully. The provider dashboard and public profile will refresh with the new information."
      );
    } catch (error) {
      console.error(
        "Error updating provider:",
        error.response?.data || error
      );

      alert(
        error.response?.data?.detail ||
        "Unable to update provider."
      );
    }
  };

  const slugify = (value) =>
    value
      .trim()
      .toLowerCase()
      .replace(/\s+/g, "-");

  const handleAddCategory =
    async () => {
      if (!newCategory.trim()) {
        return;
      }

      try {
        await api.post(
          "/admin/categories",
          {
            name:
              newCategory.trim(),

            slug:
              slugify(newCategory),

            icon: "",

            image_url: "",

            description: "",
          }
        );

        setNewCategory("");

        await Promise.all([
          fetchCategories(),
          fetchStats(),
        ]);

        window.dispatchEvent(new Event("categoriesChange"));
      } catch (error) {
        console.error(
          "Error adding category:",
          error
        );

        alert(
          error.response?.data
            ?.detail ||
          "Unable to add category."
        );
      }
    };

  const handleRenameCategory =
    async (categoryId) => {
      if (
        !editedCategoryName.trim()
      ) {
        return;
      }

      try {
        await api.put(
          `/admin/categories/${categoryId}`,
          {
            name:
              editedCategoryName.trim(),

            slug: slugify(
              editedCategoryName
            ),

            icon: "",

            image_url: "",

            description: "",
          }
        );

        setEditingCategoryId(
          null
        );

        setEditedCategoryName(
          ""
        );

        await fetchCategories();
        window.dispatchEvent(new Event("categoriesChange"));
      } catch (error) {
        console.error(
          "Error renaming category:",
          error
        );

        alert(
          error.response?.data
            ?.detail ||
          "Unable to rename category."
        );
      }
    };

  const handleDeleteCategory = async (category) => {
    const confirmed = window.confirm(
      `Delete category "${category.name}"?

This action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    try {
      await api.delete(
        `/admin/categories/${category.id}`
      );

      if (editingCategoryId === category.id) {
        setEditingCategoryId(null);
        setEditedCategoryName("");
      }

      await Promise.all([
        fetchCategories(),
        fetchStats(),
      ]);

      window.dispatchEvent(new Event("categoriesChange"));

      alert("Category deleted successfully.");
    } catch (error) {
      console.error(
        "Error deleting category:",
        error.response?.data || error
      );

      alert(
        error.response?.data?.detail ||
        "Unable to delete category."
      );
    }
  };

  const handleAddSubcategory = async () => {
    const name = newSubcategory.trim();
    if (!subcategoryCategoryId || !name) {
      alert("Select a category and enter a subcategory name.");
      return;
    }
    try {
      await api.post("/subcategories/", {
        category_id: Number(subcategoryCategoryId),
        name,
      });
      setNewSubcategory("");
      await fetchSubcategories();
      alert("Subcategory added successfully.");
    } catch (error) {
      alert(error.response?.data?.detail || "Unable to add subcategory.");
    }
  };

  const handleDeleteSubcategory = async (item) => {
    if (!window.confirm(`Delete subcategory "${item.name}"?`)) return;
    try {
      await api.delete(`/subcategories/${item.id}`);
      await fetchSubcategories();
    } catch (error) {
      alert(error.response?.data?.detail || "Unable to delete subcategory.");
    }
  };

  const getPageStatus = () => {
    if (
      [
        "approved",
        "pending",
        "rejected",
        "deleted",
      ].includes(activePage)
    ) {
      return activePage;
    }

    return "All";
  };

  const currentStatus =
    getPageStatus();

  /*
   * SEARCH
   *
   * Search now works with:
   *
   * Provider name
   * Email
   * Phone
   * City
   *
   * It filters while typing.
   */
  const filteredProviders =
    providers.filter((provider) => {
      const providerName =
        provider.full_name || "";

      const providerEmail =
        provider.email || "";

      const providerPhone =
        provider.phone || "";

      const providerCity =
        provider.city || "";

      const searchValue =
        searchTerm
          .trim()
          .toLowerCase();

      const providerStatus = provider.deletion_requested_at
        ? "deleted"
        : normalizeStatus(provider.status);

      const matchesSearch =
        !searchValue ||
        providerName
          .toLowerCase()
          .includes(searchValue) ||
        providerEmail
          .toLowerCase()
          .includes(searchValue) ||
        providerPhone
          .toLowerCase()
          .includes(searchValue) ||
        providerCity
          .toLowerCase()
          .includes(searchValue);

      const matchesPageStatus =
        currentStatus === "All" ||
        providerStatus ===
        currentStatus;

      const matchesStatusFilter =
        statusFilter === "All" ||
        providerStatus ===
        statusFilter;

      return (
        matchesSearch &&
        matchesPageStatus &&
        matchesStatusFilter
      );
    });

  const getProviderPageTitle =
    () => {
      const titles = {
        providers:
          "Total Providers",

        approved:
          "Approved Providers",

        pending:
          "Pending Providers",

        rejected:
          "Rejected Providers",

        deleted:
          "Deleted Providers",
      };

      return (
        titles[activePage] ||
        "Providers"
      );
    };

  /*
   * IMPORTANT:
   *
   * We call ProviderTable() directly below
   * instead of <ProviderTable />.
   *
   * Because this component is defined
   * inside AdminPanel.
   *
   * This prevents React from remounting
   * the search input every time
   * searchTerm changes.
   */
  const ProviderTable = () => (
    <div className="provider-interface">
      <div className="page-header">
        <div>
          <h2>
            {getProviderPageTitle()}
          </h2>

          <p>
            Review complete
            registrations and manage
            service providers.
          </p>
        </div>

        <div className="page-actions">
          <input
            type="text"
            placeholder="Search Provider..."
            className="page-search"
            value={searchTerm}
            onChange={(event) =>
              setSearchTerm(
                event.target.value
              )
            }
          />

          <select
            className="page-filter"
            value={statusFilter}
            onChange={(event) =>
              setStatusFilter(
                event.target.value
              )
            }
          >
            <option value="All">
              All Status
            </option>

            <option value="pending">
              Pending
            </option>

            <option value="approved">
              Approved
            </option>

            <option value="rejected">
              Rejected
            </option>

            <option value="deleted">
              Deleted by Admin
            </option>
          </select>
        </div>
      </div>

      <div className="provider-table-card">
        <h3>
          Provider Management
        </h3>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>
                  Provider Name
                </th>

                <th>Email</th>

                <th>
                  Phone Number
                </th>

                <th>
                  Category
                </th>

                <th>
                  Location
                </th>

                <th>Status</th>

                {activePage ===
                  "rejected" && (
                    <th>
                      Rejection Reason
                    </th>
                  )}

                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filteredProviders.length >
                0 ? (
                filteredProviders.map(
                  (provider) => {
                    const providerStatus = provider.deletion_requested_at
                      ? "deleted"
                      : normalizeStatus(provider.status);

                    const canReject =
                      [
                        "pending",
                        "approved",
                      ].includes(
                        providerStatus
                      );
const pendingServices = provider.pendingServices || [];

const hasPendingServices = pendingServices.length > 0;

const needsProviderApproval = providerStatus === "pending";

const canApproveAction =
  needsProviderApproval || hasPendingServices;
                    const isProcessing =
                      processingProviderId ===
                      provider.id;

                    const isDeleting =
                      deletingProviderId ===
                      provider.id;

                    return (
                      <tr
                        key={
                          provider.id
                        }
                      >
                        <td>
                          {
                            provider.full_name
                          }
                        </td>

                        {/* EMAIL */}
                        <td>
                          {provider.email ||
                            "Not available"}
                        </td>

                        <td>
                          {
                            provider.phone
                          }
                        </td>

                        <td>
                          {getCategoryName(
                            provider.category_id
                          )}
                        </td>

                        <td>
                          {
                            provider.city
                          }
                        </td>

                        <td>
  <span className={`status ${providerStatus}`}>
    {STATUS_LABELS[providerStatus] || providerStatus}
  </span>

  {hasPendingServices && (
    <div className="admin-pending-service-count">
      {pendingServices.length} service
      {pendingServices.length !== 1 ? "s" : ""} pending approval
    </div>
  )}
</td>

                        {activePage ===
                          "rejected" && (
                            <td className="rejection-reason-cell">
                              {provider.rejection_reason?.trim() ||
                                "No reason provided"}
                            </td>
                          )}

                        <td>
                          <div className="provider-actions">
                            <button
                              type="button"
                              className="view-btn"
                              onClick={() =>
                                openProviderDetails(
                                  provider
                                )
                              }
                            >
                              View
                            </button>

                            {providerStatus === "deleted" ? (
                              <>
                                <button
                                  type="button"
                                  className="approve-btn"
                                  disabled={isProcessing || isDeleting}
                                  onClick={() => handleRestoreProvider(provider)}
                                >
                                  {isProcessing ? "Restoring..." : "Restore"}
                                </button>
                                <button
                                  type="button"
                                  className="delete-btn permanent-delete-btn"
                                  disabled={isProcessing || isDeleting}
                                  onClick={() => handlePermanentDeleteProvider(provider)}
                                >
                                  {isDeleting ? "Deleting..." : "Permanently Delete"}
                                </button>
                              </>
                            ) : (
                              <>
                               <button
  type="button"
  className="approve-btn"
  disabled={
    !canApproveAction ||
    isProcessing ||
    isDeleting ||
    processingServiceId !== null
  }
  onClick={() => {
    if (needsProviderApproval) {
      handleApprove(provider.id);
      return;
    }

    if (pendingServices.length === 1) {
      handleServiceApproval(
        provider.id,
        pendingServices[0].id,
        "approve"
      );
      return;
    }

    if (pendingServices.length > 1) {
      alert(
        "Multiple categories are pending. Click View and approve the required category."
      );

      openProviderDetails(provider);
    }
  }}
>
  {isProcessing ? "Processing..." : "Approve"}
</button>
                               <button
  type="button"
  className="reject-btn"
  disabled={
    (!canReject && !hasPendingServices) ||
    isProcessing ||
    isDeleting ||
    processingServiceId !== null
  }
  onClick={() => {
    if (needsProviderApproval) {
      handleTableReject(provider);
      return;
    }

    if (pendingServices.length === 1) {
      handleServiceApproval(
        provider.id,
        pendingServices[0].id,
        "reject"
      );
      return;
    }

    if (pendingServices.length > 1) {
      alert(
        "Multiple categories are pending. Click View and reject the required category."
      );

      openProviderDetails(provider);
      return;
    }

    handleTableReject(provider);
  }}
>
  Reject
</button>
                                <button
                                  type="button"
                                  className="delete-btn"
                                  disabled={isProcessing || isDeleting}
                                  onClick={() => handleDeleteProvider(provider)}
                                >
                                  {isDeleting ? "Deleting..." : "Delete"}
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  }
                )
              ) : (
                <tr>
                  <td
                    colSpan={
                      activePage ===
                        "rejected"
                        ? 8
                        : 7
                    }
                    className="empty-state"
                  >
                    No providers found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );

  const renderProviderDetails =
    () => {
      if (detailsLoading) {
        return (
          <div className="admin-details-loading">
            <div className="admin-loading-spinner" />

            <p>
              Loading services,
              packages, photos, and
              documents...
            </p>
          </div>
        );
      }

      if (!selectedProvider) {
        return null;
      }

      const services =
        Array.isArray(
          selectedProvider.services
        )
          ? selectedProvider.services
          : [];

      return (
        <>
          {detailsError && (
            <div className="admin-details-error">
              {detailsError}
            </div>
          )}

          <section className="admin-detail-section">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-kicker">
                  Registration
                </span>

                <h3>
                  Provider Information
                </h3>
              </div>
            </div>

            <div className="admin-provider-overview">
              <div className="admin-provider-photo-wrap">
                {selectedProvider.profile_image ? (
                  <img
                    src={
                      selectedProvider.profile_image
                    }
                    alt={`${selectedProvider.full_name} profile`}
                    className="admin-provider-photo"
                  />
                ) : (
                  <div className="admin-provider-photo-placeholder">
                    {(
                      selectedProvider.full_name ||
                      "P"
                    )
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
              </div>

              <div className="admin-provider-title-block">
                <div className="admin-provider-title-row">
                  <h2>
                    {selectedProvider.full_name ||
                      "Provider"}
                  </h2>

                  <span
                    className={`status ${selectedProvider.deletion_requested_at ? "deleted" : selectedProvider.status}`}
                  >
                    {selectedProvider.deletion_requested_at
                      ? "Deleted by Admin"
                      : (STATUS_LABELS[selectedProvider.status] || selectedProvider.status)}
                  </span>
                </div>

                <p>
                  Submitted{" "}
                  {formatDate(
                    selectedProvider.created_at
                  )}
                </p>

                {selectedProvider.deletion_requested_at && (
                  <p className="admin-deletion-meta">
                    Deleted on {formatDate(selectedProvider.deletion_requested_at)}.
                    Recoverable until {formatDate(selectedProvider.permanent_delete_at)}.
                  </p>
                )}
              </div>
            </div>

            {isEditing ? (
              <div className="admin-edit-grid">
                <label>
                  Full Name

                  <input
                    value={
                      editedService.full_name
                    }
                    onChange={(
                      event
                    ) =>
                      setEditedService(
                        {
                          ...editedService,

                          full_name:
                            event
                              .target
                              .value,
                        }
                      )
                    }
                  />
                </label>

                <label>
                  Phone Number

                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={15}
                    value={
                      editedService.phone
                    }
                    onChange={(
                      event
                    ) =>
                      setEditedService(
                        {
                          ...editedService,

                          phone:
                            event.target.value.replace(
                              /\D/g,
                              ""
                            ),
                        }
                      )
                    }
                  />

                  <small>
                    Only the admin can
                    change this login
                    phone number.
                  </small>
                </label>

                <label>
                  Email Address

                  <input
                    type="email"
                    value={
                      editedService.email
                    }
                    onChange={(
                      event
                    ) =>
                      setEditedService(
                        {
                          ...editedService,

                          email:
                            event.target.value.replace(
                              /\s/g,
                              ""
                            ),
                        }
                      )
                    }
                  />

                  <small>
                    Only the admin can
                    change this verified
                    login email address.
                  </small>
                </label>

                <label>
                  City

                  <input
                    value={
                      editedService.city
                    }
                    onChange={(
                      event
                    ) =>
                      setEditedService(
                        {
                          ...editedService,

                          city:
                            event
                              .target
                              .value,
                        }
                      )
                    }
                  />
                </label>
              </div>
            ) : (
              <div className="admin-detail-grid">
                <DetailItem label="Full Name">
                  {selectedProvider.full_name ||
                    "Not available"}
                </DetailItem>

                {/* EMAIL IN VIEW DETAILS */}
                <DetailItem label="Email">
                  {selectedProvider.email ||
                    "Not available"}
                </DetailItem>

                <DetailItem label="Phone Number">
                  {selectedProvider.phone ||
                    "Not available"}
                </DetailItem>

                <DetailItem label="City">
                  {selectedProvider.city ||
                    "Not available"}
                </DetailItem>

                <DetailItem label="PIN Code">
                  {selectedProvider.pin_code ||
                    "Not provided"}
                </DetailItem>

                <DetailItem label="Provider Available">
                  {normalizeAvailabilityFlag(
                    selectedProvider.is_available
                  )
                    ? "Yes"
                    : "No"}
                </DetailItem>

                <DetailItem label="Average Rating">
                  {Number(
                    selectedProvider.avg_rating ||
                    0
                  ).toFixed(1)}{" "}
                  (
                  {selectedProvider.ratings_count ||
                    0}{" "}
                  ratings)
                </DetailItem>

                <DetailItem label="Completed Enquiries">
                  {selectedProvider.completed_enquiries_count ||
                    0}
                </DetailItem>
              </div>
            )}
          </section>

          <section className="admin-detail-section">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-kicker">
                  Verification
                </span>

                <h3>
                  Identity Document
                </h3>
              </div>
            </div>

            <div className="admin-document-card">
              <div className="admin-document-meta">
                <DetailItem label="ID Type">
                  {selectedProvider.id_type ||
                    "Not provided"}
                </DetailItem>

                <DetailItem label="Document Status">
                  {selectedProvider.id_document_url
                    ? "Uploaded"
                    : "Not uploaded"}
                </DetailItem>
              </div>

              {selectedProvider.id_document_url ? (
                isPdfUrl(
                  selectedProvider.id_document_url
                ) ? (
                  <div className="admin-pdf-preview">
                    <iframe
                      title={`${selectedProvider.full_name} identity document`}
                      src={
                        selectedProvider.id_document_url
                      }
                      className="admin-document-frame"
                    />

                    <a
                      href={
                        selectedProvider.id_document_url
                      }
                      target="_blank"
                      rel="noreferrer"
                      className="admin-file-link"
                    >
                      Open PDF in a new
                      tab
                    </a>
                  </div>
                ) : (
                  <a
                    href={
                      selectedProvider.id_document_url
                    }
                    target="_blank"
                    rel="noreferrer"
                    className="admin-document-image-link"
                  >
                    <img
                      src={
                        selectedProvider.id_document_url
                      }
                      alt="Provider identity document"
                      className="admin-document-image"
                    />
                  </a>
                )
              ) : (
                <div className="admin-empty-content">
                  No identity document
                  uploaded.
                </div>
              )}
            </div>
          </section>

          {(() => {
            const certificationFiles =
              getCertificationFiles(selectedProvider);

            return (
              <section className="admin-detail-section">
                <div className="admin-section-heading">
                  <div>
                    <span className="admin-section-kicker">
                      Credentials
                    </span>

                    <h3>
                      Certifications (
                      {certificationFiles.length})
                    </h3>
                  </div>
                </div>

                {certificationFiles.length > 0 ? (
                  <div className="admin-certification-grid">
                    {certificationFiles.map(
                      (certification, index) => (
                        <a
                          key={certification.id || index}
                          href={certification.url}
                          target="_blank"
                          rel="noreferrer"
                          className="admin-certification-card"
                        >
                          {isPdfUrl(
                            certification.url
                          ) ? (
                            <div className="admin-certification-icon">
                              PDF
                            </div>
                          ) : (
                            <img
                              src={certification.url}
                              alt={
                                certification.name ||
                                `Certification ${index + 1}`
                              }
                              className="admin-certification-image"
                            />
                          )}

                          <div className="admin-certification-info">
                            <strong>
                              {certification.name ||
                                `Certification ${index + 1}`}
                            </strong>
                            <span>
                              {isPdfUrl(
                                certification.url
                              )
                                ? "Open certificate PDF"
                                : "Open certificate"}
                            </span>
                          </div>
                        </a>
                      )
                    )}
                  </div>
                ) : (
                  <div className="admin-empty-content">
                    No certifications were uploaded
                    during registration.
                  </div>
                )}
              </section>
            );
          })()}

          <section className="admin-detail-section">
            <div className="admin-section-heading">
              <div>
                <span className="admin-section-kicker">
                  Services
                </span>

                <h3>
                  Registered Services (
                  {services.length})
                </h3>
              </div>
            </div>

            {services.length > 0 ? (
              <div className="admin-services-list">
                {services.map(
                  (
                    service,
                    serviceIndex
                  ) => {
                    const offers =
                      Array.isArray(
                        service.offers
                      )
                        ? service.offers
                        : [];

                    const portfolioImages =
                      Array.isArray(
                        service.portfolio_images
                      )
                        ? service.portfolio_images
                        : [];

                    const serviceDisplayName =
                      service.service_name ||
                      `Service ${serviceIndex +
                      1
                      }`;

                    return (
                      <article
                        id={`admin-service-${service.id}`}
                        className={`admin-service-card${
                          Number(service.id) === Number(highlightServiceId)
                            ? " admin-service-highlight"
                            : ""
                        }`}
                        key={
                          service.id
                        }
                      >
                        <div className="admin-service-header">
                          {service.service_profile_image ? (
                            <img
                              src={
                                service.service_profile_image
                              }
                              alt={
                                service.service_name ||
                                "Service"
                              }
                              className="admin-service-cover"
                            />
                          ) : (
                            <div className="admin-service-cover-placeholder">
                              Service{" "}
                              {serviceIndex +
                                1}
                            </div>
                          )}

                          <div className="admin-service-heading-copy">
                            <h4>
                              {
                                serviceDisplayName
                              }
                            </h4>

                            <p>
                              {service.category_name ||
                                "Uncategorized"}
                            </p>
                          </div>
                          {/* INDIVIDUAL SERVICE APPROVAL */}
<div className="admin-service-approval-section">

  <div className="admin-service-approval-info">
    <span>Admin Approval Status:</span>

    <span
      className={`status ${normalizeStatus(
        service.approval_status
      )}`}
    >
      {STATUS_LABELS[
        normalizeStatus(service.approval_status)
      ] || "Pending"}
    </span>
  </div>

  {normalizeStatus(service.approval_status) === "rejected" &&
    service.rejection_reason && (
      <p className="admin-service-rejection-reason">
        Rejection Reason: {service.rejection_reason}
      </p>
    )}

  {!selectedProvider.deletion_requested_at && (
    <div className="admin-service-approval-buttons">

      <button
        type="button"
        className="approve-btn"
        disabled={
          normalizeStatus(service.approval_status) === "approved" ||
          processingServiceId === service.id ||
          processingServiceId !== null
        }
        onClick={() =>
          handleServiceApproval(
            selectedProvider.id,
            service.id,
            "approve"
          )
        }
      >
        {processingServiceId === service.id
          ? "Processing..."
          : "Approve"}
      </button>

      <button
        type="button"
        className="reject-btn"
        disabled={
          normalizeStatus(service.approval_status) === "rejected" ||
          processingServiceId === service.id ||
          processingServiceId !== null
        }
        onClick={() =>
          handleServiceApproval(
            selectedProvider.id,
            service.id,
            "reject"
          )
        }
      >
        Reject
      </button>

    </div>
  )}

</div>
                        </div>

                        <div className="admin-detail-grid compact">
                          <DetailItem label="Service Available">
                            {normalizeAvailabilityFlag(
                              service.is_item_available
                            )
                              ? "Yes"
                              : "No"}
                          </DetailItem>

                          <DetailItem label="Created">
                            {formatDate(
                              service.created_at
                            )}
                          </DetailItem>

                          <DetailItem label="Last Updated">
                            {formatDate(
                              service.updated_at
                            )}
                          </DetailItem>

                          <DetailItem
                            label="Service Bio"
                            wide
                          >
                            {service.service_bio || "Not provided"}
                          </DetailItem>

                          <DetailItem
                            label="Experience in this field"
                            wide
                          >
                            {service.experience || "Not provided"}
                          </DetailItem>
                        </div>

                        <div className="admin-subsection">
                          <div className="admin-subsection-title">
                            <h5>
                              Packages /
                              Offers —{" "}
                              {
                                serviceDisplayName
                              }
                            </h5>
                          </div>

                          {offers.length >
                            0 ? (
                            <div className="admin-offers-grid">
                              {offers.map(
                                (
                                  offer
                                ) => (
                                  <div
                                    className="admin-offer-card"
                                    key={
                                      offer.id
                                    }
                                  >
                                    <h6>
                                      {
                                        offer.offer_name
                                      }
                                    </h6>

                                    <p>
                                      {formatPrice(
                                        offer.price_min
                                      )}{" "}
                                      –{" "}
                                      {formatPrice(
                                        offer.price_max
                                      )}
                                    </p>
                                  </div>
                                )
                              )}
                            </div>
                          ) : (
                            <div className="admin-empty-content">
                              No packages
                              were added
                              for this
                              service.
                            </div>
                          )}
                        </div>

                        <div className="admin-subsection">
                          <div className="admin-subsection-title">
                            <h5>
                              Portfolio —{" "}
                              {
                                serviceDisplayName
                              }
                            </h5>
                          </div>

                          {portfolioImages.length >
                            0 ? (
                            <div className="admin-portfolio-grid">
                              {portfolioImages.map(
                                (
                                  image,
                                  imageIndex
                                ) => (
                                  <a
                                    key={
                                      image.id
                                    }
                                    href={
                                      image.image_url
                                    }
                                    target="_blank"
                                    rel="noreferrer"
                                    className="admin-portfolio-link"
                                  >
                                    <img
                                      src={
                                        image.image_url
                                      }
                                      alt={`${service.service_name ||
                                        "Service"
                                        } portfolio ${imageIndex +
                                        1
                                        }`}
                                      className="admin-portfolio-image"
                                    />
                                  </a>
                                )
                              )}
                            </div>
                          ) : (
                            <div className="admin-empty-content">
                              No
                              portfolio
                              photos
                              were
                              uploaded.
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  }
                )}
              </div>
            ) : (
              <div className="admin-empty-content large">
                No service listing is
                connected to this
                provider registration.
              </div>
            )}
          </section>

          {selectedProvider.status ===
            "rejected" && (
              <div className="rejection-reason-display">
                <strong>
                  Rejection Reason:
                </strong>

                <p>
                  {selectedProvider.rejection_reason?.trim() ||
                    "No reason provided"}
                </p>
              </div>
            )}

          {[
            "pending",
            "approved",
          ].includes(
            normalizeStatus(
              selectedProvider.status
            )
          ) && (
              <div className="rejection-box">
                <label>
                  Rejection Reason
                </label>

                <textarea
                  placeholder="Explain why this provider is being rejected..."
                  value={
                    rejectionReason
                  }
                  onChange={(event) =>
                    setRejectionReason(
                      event.target
                        .value
                    )
                  }
                />
              </div>
            )}
        </>
      );
    };

  const DeletedProvidersTable = ({
    providers: deletedList,
    searchTerm: deletedSearchTerm,
    setSearchTerm: setDeletedSearchTerm,
    onRestore,
    onPermanentDelete,
    onView,
    processingProviderId: deletedProcessingId,
    deletingProviderId: deletedDeletingId,
    formatDate: deletedFormatDate,
  }) => {
    const filteredDeleted = deletedList.filter((provider) => {
      const q = String(deletedSearchTerm || "").trim().toLowerCase();
      if (!q) return true;
      return [provider.full_name, provider.email, provider.phone, provider.city]
        .some((value) => String(value || "").toLowerCase().includes(q));
    });

    return (
      <div className="provider-interface deleted-providers-interface">
        <div className="page-header">
          <div>
            <h2>Deleted Providers</h2>
            <p>Separate list of accounts deleted by the admin and still recoverable.</p>
          </div>
          <div className="page-actions">
            <input
              type="text"
              placeholder="Search Deleted Provider..."
              className="page-search"
              value={deletedSearchTerm}
              onChange={(event) => setDeletedSearchTerm(event.target.value)}
            />
          </div>
        </div>
        <div className="provider-table-card">
          <h3>Deleted Provider Accounts ({filteredDeleted.length})</h3>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Provider Name</th><th>Email</th><th>Phone</th><th>Location</th><th>Deleted On</th><th>Recoverable Until</th><th>Actions</th></tr></thead>
              <tbody>
                {filteredDeleted.length ? filteredDeleted.map((provider) => {
                  const processing = deletedProcessingId === provider.id;
                  const deleting = deletedDeletingId === provider.id;
                  return (
                    <tr key={provider.id}>
                      <td>{provider.full_name || "—"}</td>
                      <td>{provider.email || "—"}</td>
                      <td>{provider.phone || "—"}</td>
                      <td>{provider.city || "—"}</td>
                      <td>{deletedFormatDate(provider.deletion_requested_at)}</td>
                      <td>{deletedFormatDate(provider.permanent_delete_at)}</td>
                      <td>
                        <div className="provider-actions">
                          <button type="button" className="view-btn" onClick={() => onView(provider)}>View</button>
                          <button type="button" className="approve-btn" disabled={processing || deleting} onClick={() => onRestore(provider)}>{processing ? "Restoring..." : "Restore"}</button>
                          <button type="button" className="delete-btn permanent-delete-btn" disabled={processing || deleting} onClick={() => onPermanentDelete(provider)}>{deleting ? "Deleting..." : "Permanently Delete"}</button>
                        </div>
                      </td>
                    </tr>
                  );
                }) : (
                  <tr><td colSpan="7" className="empty-table-message">No deleted providers are currently in the recovery list.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="admin-container">
      <div className="admin-header">
        <div>
          <h1>
            Admin Dashboard
          </h1>

          <p>
            Manage Providers and
            Categories
          </p>
        </div>
      </div>

      {activePage !==
        "dashboard" && (
          <button
            type="button"
            className="back-btn"
            onClick={() => {
              setActivePage(
                "dashboard"
              );

              setSearchTerm("");

              setStatusFilter(
                "All"
              );
            }}
          >
            ← Back to Dashboard
          </button>
        )}

      {activePage ===
        "dashboard" && (
          <div className="admin-stats-grid">
            <div
              className="admin-stat-card"
              onClick={() =>
                setActivePage(
                  "providers"
                )
              }
            >
              <div className="admin-card-icon">
                👥
              </div>

              <div className="admin-stat-number">
                {
                  stats.totalProviders
                }
              </div>

              <h3>
                Total Providers
              </h3>

              <p>
                All registered service
                providers
              </p>
            </div>

            <div
              className="admin-stat-card"
              onClick={() =>
                setActivePage(
                  "approved"
                )
              }
            >
              <div className="admin-card-icon">
                ✓
              </div>

              <div className="admin-stat-number">
                {
                  stats.approvedProviders
                }
              </div>

              <h3>
                Approved Providers
              </h3>

              <p>
                Verified providers
              </p>
            </div>

            <div
              className="admin-stat-card"
              onClick={() =>
                setActivePage(
                  "pending"
                )
              }
            >
              <div className="admin-card-icon">
                ⌛
              </div>

              <div className="admin-stat-number">
                {
                  stats.pendingProviders
                }
              </div>

              <h3>
                Pending Providers
              </h3>

              <p>
                Waiting for approval
              </p>
            </div>

            <div
              className="admin-stat-card"
              onClick={() =>
                setActivePage(
                  "rejected"
                )
              }
            >
              <div className="admin-card-icon">
                ✕
              </div>

              <div className="admin-stat-number">
                {
                  stats.rejectedProviders
                }
              </div>

              <h3>
                Rejected Providers
              </h3>

              <p>
                Rejected applications
              </p>
            </div>

            <div
              className="admin-stat-card deleted-provider-stat-card"
              onClick={() => {
                setActivePage("deleted");
                setSearchTerm("");
                setStatusFilter("All");
              }}
            >
              <div className="admin-card-icon">🗑️</div>
              <div className="admin-stat-number">{deletedProviders.length}</div>
              <h3>Deleted Providers</h3>
              <p>Accounts within the 15-day recovery period</p>
            </div>

            <div
              className="admin-stat-card"
              onClick={() =>
                setActivePage(
                  "categories"
                )
              }
            >
              <div className="admin-card-icon">
                ▦
              </div>

              <div className="admin-stat-number">
                {
                  stats.totalCategories
                }
              </div>

              <h3>
                Categories
              </h3>

              <p>
                Available service
                categories
              </p>
            </div>
          </div>
        )}

      {[
        "providers",
        "approved",
        "pending",
        "rejected",
      ].includes(activePage) &&
        ProviderTable()}

      {activePage === "deleted" && (
        <DeletedProvidersTable
          providers={deletedProviders}
          searchTerm={searchTerm}
          setSearchTerm={setSearchTerm}
          onRestore={handleRestoreProvider}
          onPermanentDelete={handlePermanentDeleteProvider}
          onView={openProviderDetails}
          processingProviderId={processingProviderId}
          deletingProviderId={deletingProviderId}
          formatDate={formatDate}
        />
      )}

      {activePage ===
        "categories" && (
          <div className="category-interface">
            <div className="page-header">
              <div>
                <h2>
                  Category Management
                </h2>

                <p>
                  Manage all available
                  service categories
                  here.
                </p>
              </div>
            </div>

            <div className="category-table-card">
              <h3>
                Categories
              </h3>

              <table>
                <thead>
                  <tr>
                    <th>
                      Category Name
                    </th>

                    <th>
                      Actions
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {categories.map(
                    (category) => (
                      <tr
                        key={
                          category.id
                        }
                      >
                        <td>
                          {editingCategoryId ===
                            category.id ? (
                            <input
                              className="category-edit-input"
                              value={
                                editedCategoryName
                              }
                              onChange={(
                                event
                              ) =>
                                setEditedCategoryName(
                                  event
                                    .target
                                    .value
                                )
                              }
                            />
                          ) : (
                            category.name
                          )}
                        </td>

                        <td>
                          <div className="category-action-buttons">
                            {editingCategoryId ===
                              category.id ? (
                              <>
                                <button
                                  type="button"
                                  className="approve-btn"
                                  onClick={() =>
                                    handleRenameCategory(
                                      category.id
                                    )
                                  }
                                >
                                  Save
                                </button>

                                <button
                                  type="button"
                                  className="close-btn"
                                  onClick={() => {
                                    setEditingCategoryId(
                                      null
                                    );

                                    setEditedCategoryName(
                                      ""
                                    );
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="view-btn"
                                  onClick={() => {
                                    setEditingCategoryId(
                                      category.id
                                    );

                                    setEditedCategoryName(
                                      category.name
                                    );
                                  }}
                                >
                                  Rename
                                </button>

                                <button
                                  type="button"
                                  className="category-delete-btn"
                                  onClick={() =>
                                    handleDeleteCategory(
                                      category
                                    )
                                  }
                                >
                                  Delete
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  )}
                </tbody>
              </table>

              <div className="category-add">
                <input
                  type="text"
                  placeholder="Category Name"
                  value={
                    newCategory
                  }
                  onChange={(event) =>
                    setNewCategory(
                      event.target
                        .value
                    )
                  }
                />

                <button
                  type="button"
                  className="approve-btn"
                  onClick={
                    handleAddCategory
                  }
                >
                  Add Category
                </button>
              </div>

              <div className="subcategory-manager">
                <h3>Subcategory Management</h3>
                <p>Add subcategories under a category. Saved subcategories are used in provider registration, My Services, and Explore filters.</p>
                <div className="subcategory-add-row">
                  <select
                    aria-label="Select category for subcategory"
                    value={subcategoryCategoryId}
                    onChange={(event) => setSubcategoryCategoryId(event.target.value)}
                  >
                    <option value="">Select Category</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>{category.name}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    maxLength={150}
                    placeholder="Subcategory name"
                    value={newSubcategory}
                    onChange={(event) => setNewSubcategory(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") handleAddSubcategory(); }}
                  />
                  <button type="button" className="view-btn" onClick={handleAddSubcategory}>Add Subcategory</button>
                </div>
                <div className="subcategory-list">
                  {categories.map((category) => {
                    const items = subcategories.filter((item) => Number(item.category_id) === Number(category.id));
                    return (
                      <div className="subcategory-category-row" key={category.id}>
                        <strong>{category.name}</strong>
                        <div className="subcategory-chip-list">
                          {items.length ? items.map((item) => (
                            <span className="subcategory-admin-chip" key={item.id}>
                              {item.name}
                              <button type="button" aria-label={`Delete ${item.name}`} onClick={() => handleDeleteSubcategory(item)}>×</button>
                            </span>
                          )) : <span className="subcategory-empty">No saved subcategories</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>
          </div>
        )}

      {showModal &&
        selectedProvider && (
          <div
            className="modal-overlay"
            onClick={
              closeProviderDetails
            }
          >
            <div
              className="modal admin-provider-details-modal"
              onClick={(event) =>
                event.stopPropagation()
              }
            >
              <button
                type="button"
                className="admin-modal-close-icon"
                onClick={
                  closeProviderDetails
                }
                aria-label="Close provider details"
              >
                ×
              </button>

              {renderProviderDetails()}

              {!detailsLoading && (
                <div className="modal-buttons admin-modal-actions">
                  {selectedProvider.deletion_requested_at ? (
                    <>
                      <button
                        type="button"
                        className="approve-btn"
                        disabled={processingProviderId === selectedProvider.id || deletingProviderId === selectedProvider.id}
                        onClick={() => handleRestoreProvider(selectedProvider)}
                      >
                        {processingProviderId === selectedProvider.id ? "Restoring..." : "Restore Provider"}
                      </button>

                      <button
                        type="button"
                        className="delete-btn permanent-delete-btn"
                        disabled={deletingProviderId === selectedProvider.id}
                        onClick={() => handlePermanentDeleteProvider(selectedProvider)}
                      >
                        {deletingProviderId === selectedProvider.id ? "Deleting..." : "Permanently Delete"}
                      </button>
                    </>
                  ) : (
                    <>
                   <button
  type="button"
  className="approve-btn"
  disabled={
    normalizeStatus(selectedProvider.status) === "approved" ||
    processingProviderId === selectedProvider.id ||
    deletingProviderId === selectedProvider.id
  }
  onClick={() => handleApprove(selectedProvider.id)}
>
  {processingProviderId === selectedProvider.id
    ? "Processing..."
    : "Approve Provider"}
</button>

                      {["pending", "approved"].includes(normalizeStatus(selectedProvider.status)) && (
                        <button
                          type="button"
                          className="reject-btn"
                          disabled={processingProviderId === selectedProvider.id || deletingProviderId === selectedProvider.id}
                          onClick={() => handleReject(selectedProvider.id, rejectionReason)}
                        >
                          Reject Provider
                        </button>
                      )}

                      {!isEditing ? (
                        <button
                          type="button"
                          className="view-btn"
                          onClick={() => {
                            setEditValues(selectedProvider);
                            setIsEditing(true);
                          }}
                        >
                          Edit Basic Details
                        </button>
                      ) : (
                        <>
                          <button type="button" className="approve-btn" onClick={handleSaveEdit}>Save Changes</button>
                          <button
                            type="button"
                            className="close-btn"
                            onClick={() => {
                              setEditValues(selectedProvider);
                              setIsEditing(false);
                            }}
                          >
                            Cancel Edit
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        className="delete-btn"
                        disabled={deletingProviderId === selectedProvider.id}
                        onClick={() => handleDeleteProvider(selectedProvider)}
                      >
                        {deletingProviderId === selectedProvider.id ? "Deleting..." : "Delete Provider"}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    className="close-btn"
                    onClick={
                      closeProviderDetails
                    }
                  >
                    Close
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
    </div>
  );
};

// ---------------------------------------------------------------------
// Admin route guard.
// The dashboard (AdminPanelContent) is only rendered when an admin is
// logged in. Otherwise the visitor is redirected to the login page and
// none of the dashboard code runs, so no admin API calls are made.
// It also re-checks whenever the login state changes (logout in this
// tab via the "authChange" event, or in another tab via "storage").
// ---------------------------------------------------------------------
const isAdminLoggedIn = () => {
  try {
    return (
      localStorage.getItem("isLoggedIn") === "true" &&
      localStorage.getItem("role") === "admin"
    );
  } catch {
    return false;
  }
};

const AdminPanel = () => {
  const [authorized, setAuthorized] = useState(isAdminLoggedIn);

  useEffect(() => {
    const syncAuth = () => setAuthorized(isAdminLoggedIn());

    window.addEventListener("authChange", syncAuth);
    window.addEventListener("storage", syncAuth);

    return () => {
      window.removeEventListener("authChange", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  if (!authorized) {
    return <Navigate to="/login" replace />;
  }

  return <AdminPanelContent />;
};

export default AdminPanel;