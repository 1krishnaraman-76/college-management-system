import { useCallback, useEffect, useState } from "react";
import {
  BedDouble,
  Briefcase,
  Bus,
  CalendarDays,
  Check,
  Megaphone,
  MessageSquareWarning,
  PlaneTakeoff,
  Plus,
  RefreshCw,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import {
  allocateHostel,
  allocateTransport,
  applyLeave,
  applyPlacementDrive,
  createEvent,
  createHostelRoom,
  createNotice,
  createPlacementDrive,
  createTransportRoute,
  deleteNotice,
  fetchComplaints,
  fetchEvents,
  fetchHostels,
  fetchLeaves,
  fetchNotices,
  fetchPlacements,
  fetchStudents,
  fetchTransport,
  reviewLeave,
  submitComplaint,
  updateComplaint,
  updatePlacementApplication,
} from "../../services/erpService";
import Alert from "../../components/ui/Alert";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader } from "../../components/ui/Card";
import DataTable from "../../components/ui/DataTable";
import { FormInput, FormSelect, FormTextarea } from "../../components/ui/FormField";
import Modal from "../../components/ui/Modal";
import PageHeader from "../../components/ui/PageHeader";
import StatusBadge from "../../components/ui/StatusBadge";

/**
 * Campus Operations Hub (Phase 12):
 * Notices, Leave Management, Hostels, Transport, Placements, Events & Complaints.
 */
export default function CampusOperationsPage({ defaultTab = "notices" }) {
  const { hasRole } = useAuth();
  const isAdmin = hasRole("super_admin", "college_admin");
  const canPublishNotice = hasRole("super_admin", "college_admin", "principal", "hod", "placement_officer");
  const canApproveLeave = hasRole("super_admin", "college_admin", "principal", "hod");
  const canManagePlacements = hasRole("super_admin", "college_admin", "placement_officer");
  const isStudent = hasRole("student");

  const [tab, setTab] = useState(defaultTab);
  const [notices, setNotices] = useState([]);
  const [leaves, setLeaves] = useState([]);
  const [hostels, setHostels] = useState({ rooms: [], allocations: [] });
  const [transport, setTransport] = useState({ routes: [], allocations: [] });
  const [placements, setPlacements] = useState({ drives: [], applications: [] });
  const [events, setEvents] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [students, setStudents] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [banner, setBanner] = useState("");

  // Modals state
  const [modalType, setModalType] = useState(null);
  const [saving, setSaving] = useState(false);

  const [noticeForm, setNoticeForm] = useState({ title: "", content: "", isPinned: false });
  const [leaveForm, setLeaveForm] = useState({
    leaveType: "casual",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });
  const [roomForm, setRoomForm] = useState({
    hostelName: "Block A Boys Hostel",
    roomNumber: "101",
    roomType: "double",
    capacity: "2",
    monthlyFee: "4500",
  });
  const [allocHostelForm, setAllocHostelForm] = useState({ roomId: "", studentId: "" });
  const [routeForm, setRouteForm] = useState({
    routeCode: "R-01",
    routeName: "City Center Express",
    vehicleNumber: "MH-12-AB-1024",
    driverName: "Ramesh Kumar",
    monthlyFee: "1500",
  });
  const [allocTransForm, setAllocTransForm] = useState({ routeId: "", studentId: "", pickupStop: "Main Square" });
  const [driveForm, setDriveForm] = useState({
    companyName: "",
    jobRole: "",
    packageLpa: "8.5",
    eligibilityCgpa: "7.0",
    driveDate: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    location: "Campus Auditorium",
  });
  const [eventForm, setEventForm] = useState({
    title: "",
    eventType: "Technical Fest",
    venue: "Main Auditorium",
    startDatetime: new Date().toISOString().slice(0, 10) + " 10:00:00",
    endDatetime: new Date().toISOString().slice(0, 10) + " 17:00:00",
  });
  const [compForm, setCompForm] = useState({
    category: "Infrastructure",
    subject: "",
    description: "",
    priority: "medium",
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [nRes, lRes, hRes, tRes, pRes, eRes, cRes] = await Promise.all([
        fetchNotices(),
        fetchLeaves(),
        fetchHostels(),
        fetchTransport(),
        fetchPlacements(),
        fetchEvents(),
        fetchComplaints(),
      ]);
      setNotices(nRes?.data?.items || []);
      setLeaves(lRes?.data?.items || []);
      setHostels(hRes?.data || { rooms: [], allocations: [] });
      setTransport(tRes?.data || { routes: [], allocations: [] });
      setPlacements(pRes?.data || { drives: [], applications: [] });
      setEvents(eRes?.data?.items || []);
      setComplaints(cRes?.data?.items || []);

      if (isAdmin) {
        const sRes = await fetchStudents({ limit: 100 });
        setStudents(sRes?.data?.items || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load campus operations.");
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const runAction = async (fn, successMsg) => {
    setSaving(true);
    setError("");
    try {
      await fn();
      setBanner(successMsg);
      setModalType(null);
      await loadAll();
    } catch (err) {
      setError(err.response?.data?.message || "Action failed.");
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: "notices", label: `Notices (${notices.length})`, icon: Megaphone },
    { id: "leaves", label: `Leave Requests (${leaves.length})`, icon: PlaneTakeoff },
    { id: "placements", label: `Placements (${placements.drives?.length || 0})`, icon: Briefcase },
    { id: "hostels", label: `Hostels (${hostels.rooms?.length || 0})`, icon: BedDouble },
    { id: "transport", label: `Transport (${transport.routes?.length || 0})`, icon: Bus },
    { id: "events", label: `Events (${events.length})`, icon: CalendarDays },
    { id: "complaints", label: `Complaints (${complaints.length})`, icon: MessageSquareWarning },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campus Operations & Portals"
        subtitle="Notices, Leave Approvals, Placements, Hostel, Transport, Events, and Feedback."
        badge="Campus ERP"
        badgeTone="navy"
        actions={
          <Button variant="outline" icon={RefreshCw} loading={loading} onClick={loadAll}>
            Refresh
          </Button>
        }
      />

      {banner && <Alert tone="success" title="Success">{banner}</Alert>}
      {error && <Alert tone="error" title="Error">{error}</Alert>}

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <Button
              key={t.id}
              size="sm"
              variant={tab === t.id ? "primary" : "outline"}
              icon={Icon}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </Button>
          );
        })}
      </div>

      {/* NOTICES */}
      {tab === "notices" && (
        <Card>
          <CardHeader
            title="College Notice Board"
            action={
              canPublishNotice && (
                <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("notice")}>
                  Publish Notice
                </Button>
              )
            }
          />
          <CardContent className="space-y-3">
            {notices.map((n) => (
              <div key={n.id} className="rounded-xl border border-slate-200 p-4 text-xs dark:border-slate-800">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                    <p className="text-[11px] text-slate-400">
                      By {n.publisherName || "Admin"} • {new Date(n.publishedAt).toLocaleString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {n.isPinned ? <StatusBadge tone="warning">Pinned</StatusBadge> : null}
                    {canApproveLeave && (
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() => runAction(() => deleteNotice(n.id), "Notice removed.")}
                      >
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
                <p className="mt-2 whitespace-pre-line text-slate-600 dark:text-slate-300">{n.content}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* LEAVES */}
      {tab === "leaves" && (
        <DataTable
          columns={[
            { key: "applicantName", label: "Applicant", sortable: true },
            { key: "leaveType", label: "Type", render: (r) => <StatusBadge tone="info">{r.leaveType}</StatusBadge> },
            { key: "startDate", label: "From" },
            { key: "endDate", label: "To" },
            { key: "reason", label: "Reason" },
            {
              key: "status",
              label: "Status",
              render: (r) => (
                <StatusBadge tone={r.status === "approved" ? "success" : r.status === "rejected" ? "danger" : "warning"}>
                  {r.status}
                </StatusBadge>
              ),
            },
            ...(canApproveLeave
              ? [
                  {
                    key: "actions",
                    label: "Review",
                    render: (r) =>
                      r.status === "pending" && (
                        <div className="flex gap-1">
                          <Button
                            size="sm"
                            variant="outline"
                            icon={Check}
                            onClick={() => runAction(() => reviewLeave(r.id, { status: "approved" }), "Leave approved.")}
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            icon={X}
                            className="text-rose-600"
                            onClick={() => runAction(() => reviewLeave(r.id, { status: "rejected" }), "Leave rejected.")}
                          >
                            Reject
                          </Button>
                        </div>
                      ),
                  },
                ]
              : []),
          ]}
          data={leaves}
          rowKey="id"
          toolbarActions={
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("leave")}>
              Apply for Leave
            </Button>
          }
        />
      )}

      {/* PLACEMENTS */}
      {tab === "placements" && (
        <div className="space-y-6">
          <DataTable
            columns={[
              { key: "companyName", label: "Company", sortable: true },
              { key: "jobRole", label: "Role", sortable: true },
              { key: "packageLpa", label: "Package (LPA)", render: (r) => (r.packageLpa ? `${r.packageLpa} LPA` : "—") },
              { key: "eligibilityCgpa", label: "Min CGPA" },
              { key: "driveDate", label: "Drive Date" },
              { key: "applicantsCount", label: "Applicants" },
              {
                key: "actions",
                label: "Action",
                render: (r) =>
                  isStudent ? (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => runAction(() => applyPlacementDrive(r.id), `Applied to ${r.companyName}!`)}
                    >
                      Apply
                    </Button>
                  ) : (
                    <StatusBadge tone="navy">{r.status}</StatusBadge>
                  ),
              },
            ]}
            data={placements.drives || []}
            rowKey="id"
            toolbarActions={
              canManagePlacements && (
                <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("drive")}>
                  New Placement Drive
                </Button>
              )
            }
          />

          {canManagePlacements && (
            <DataTable
              columns={[
                { key: "companyName", label: "Company" },
                { key: "rollNumber", label: "Roll No" },
                { key: "studentName", label: "Student" },
                {
                  key: "status",
                  label: "Status",
                  render: (r) => <StatusBadge tone={r.status === "selected" ? "success" : "info"}>{r.status}</StatusBadge>,
                },
                {
                  key: "actions",
                  label: "Update",
                  render: (r) => (
                    <div className="flex gap-1">
                      <Button size="sm" variant="outline" onClick={() => runAction(() => updatePlacementApplication(r.id, { status: "shortlisted" }), "Shortlisted.")}>
                        Shortlist
                      </Button>
                      <Button size="sm" variant="primary" onClick={() => runAction(() => updatePlacementApplication(r.id, { status: "selected" }), "Marked selected!")}>
                        Select
                      </Button>
                    </div>
                  ),
                },
              ]}
              data={placements.applications || []}
              rowKey="id"
              searchPlaceholder="Search placement applications..."
            />
          )}
        </div>
      )}

      {/* HOSTELS */}
      {tab === "hostels" && (
        <div className="space-y-6">
          <DataTable
            columns={[
              { key: "hostelName", label: "Hostel", sortable: true },
              { key: "roomNumber", label: "Room #" },
              { key: "roomType", label: "Type" },
              { key: "occupiedCount", label: "Occupancy", render: (r) => `${r.occupiedCount} / ${r.capacity}` },
              { key: "monthlyFee", label: "Monthly Fee", render: (r) => `₹${r.monthlyFee}` },
              { key: "status", label: "Status", render: (r) => <StatusBadge tone={r.status === "available" ? "success" : "warning"}>{r.status}</StatusBadge> },
            ]}
            data={hostels.rooms || []}
            rowKey="id"
            toolbarActions={
              isAdmin && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => {
                    setAllocHostelForm({
                      roomId: hostels.rooms?.[0]?.id ? String(hostels.rooms[0].id) : "",
                      studentId: students[0]?.id ? String(students[0].id) : "",
                    });
                    setModalType("allocHostel");
                  }}>
                    Allocate Student
                  </Button>
                  <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("room")}>
                    Add Room
                  </Button>
                </div>
              )
            }
          />
          <DataTable
            columns={[
              { key: "hostelName", label: "Hostel" },
              { key: "roomNumber", label: "Room" },
              { key: "rollNumber", label: "Roll No" },
              { key: "studentName", label: "Student" },
              { key: "allocatedOn", label: "Allocated On" },
              { key: "status", label: "Status" },
            ]}
            data={hostels.allocations || []}
            rowKey="id"
          />
        </div>
      )}

      {/* TRANSPORT */}
      {tab === "transport" && (
        <div className="space-y-6">
          <DataTable
            columns={[
              { key: "routeCode", label: "Code" },
              { key: "routeName", label: "Route Name" },
              { key: "vehicleNumber", label: "Bus #" },
              { key: "driverName", label: "Driver" },
              { key: "monthlyFee", label: "Monthly Fee", render: (r) => `₹${r.monthlyFee}` },
            ]}
            data={transport.routes || []}
            rowKey="id"
            toolbarActions={
              isAdmin && (
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => {
                    setAllocTransForm({
                      routeId: transport.routes?.[0]?.id ? String(transport.routes[0].id) : "",
                      studentId: students[0]?.id ? String(students[0].id) : "",
                      pickupStop: "Main Square",
                    });
                    setModalType("allocTrans");
                  }}>
                    Assign Bus Pass
                  </Button>
                  <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("route")}>
                    Add Route
                  </Button>
                </div>
              )
            }
          />
          <DataTable
            columns={[
              { key: "routeCode", label: "Route" },
              { key: "rollNumber", label: "Roll No" },
              { key: "studentName", label: "Student" },
              { key: "pickupStop", label: "Pickup Stop" },
              { key: "allocatedOn", label: "Issued On" },
            ]}
            data={transport.allocations || []}
            rowKey="id"
          />
        </div>
      )}

      {/* EVENTS */}
      {tab === "events" && (
        <DataTable
          columns={[
            { key: "title", label: "Event Title", sortable: true },
            { key: "eventType", label: "Category", render: (r) => <StatusBadge tone="navy">{r.eventType}</StatusBadge> },
            { key: "venue", label: "Venue" },
            { key: "startDatetime", label: "Starts", render: (r) => new Date(r.startDatetime).toLocaleString() },
          ]}
          data={events}
          rowKey="id"
          toolbarActions={
            canManagePlacements && (
              <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("event")}>
                Create Event
              </Button>
            )
          }
        />
      )}

      {/* COMPLAINTS */}
      {tab === "complaints" && (
        <DataTable
          columns={[
            { key: "submitterName", label: "Submitted By" },
            { key: "category", label: "Category" },
            { key: "subject", label: "Subject" },
            { key: "priority", label: "Priority", render: (r) => <StatusBadge tone={r.priority === "urgent" ? "danger" : "info"}>{r.priority}</StatusBadge> },
            { key: "status", label: "Status", render: (r) => <StatusBadge tone={r.status === "resolved" ? "success" : "warning"}>{r.status}</StatusBadge> },
            ...(canApproveLeave
              ? [
                  {
                    key: "actions",
                    label: "Resolve",
                    render: (r) =>
                      r.status !== "resolved" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => runAction(() => updateComplaint(r.id, { status: "resolved", resolutionNotes: "Resolved by administration" }), "Complaint resolved.")}
                        >
                          Mark Resolved
                        </Button>
                      ),
                  },
                ]
              : []),
          ]}
          data={complaints}
          rowKey="id"
          toolbarActions={
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setModalType("complaint")}>
              Submit Feedback / Complaint
            </Button>
          }
        />
      )}

      {/* MODALS */}
      <Modal open={modalType === "notice"} onClose={() => setModalType(null)} title="Publish Notice" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => createNotice(noticeForm), "Notice published.")}>Publish</Button></>}>
        <div className="space-y-3">
          <FormInput id="nt-t" label="Title" required value={noticeForm.title} onChange={(e) => setNoticeForm((p) => ({ ...p, title: e.target.value }))} />
          <FormTextarea id="nt-c" label="Content" required value={noticeForm.content} onChange={(e) => setNoticeForm((p) => ({ ...p, content: e.target.value }))} />
        </div>
      </Modal>

      <Modal open={modalType === "leave"} onClose={() => setModalType(null)} title="Apply for Leave" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => applyLeave(leaveForm), "Leave submitted.")}>Submit</Button></>}>
        <div className="space-y-3">
          <FormSelect id="lv-t" label="Leave Type" value={leaveForm.leaveType} onChange={(e) => setLeaveForm((p) => ({ ...p, leaveType: e.target.value }))} options={["casual", "sick", "academic", "emergency", "other"]} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="lv-s" type="date" label="Start Date" value={leaveForm.startDate} onChange={(e) => setLeaveForm((p) => ({ ...p, startDate: e.target.value }))} />
            <FormInput id="lv-e" type="date" label="End Date" value={leaveForm.endDate} onChange={(e) => setLeaveForm((p) => ({ ...p, endDate: e.target.value }))} />
          </div>
          <FormTextarea id="lv-r" label="Reason" required value={leaveForm.reason} onChange={(e) => setLeaveForm((p) => ({ ...p, reason: e.target.value }))} />
        </div>
      </Modal>

      <Modal open={modalType === "drive"} onClose={() => setModalType(null)} title="Create Placement Drive" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => createPlacementDrive({ ...driveForm, packageLpa: Number(driveForm.packageLpa), eligibilityCgpa: Number(driveForm.eligibilityCgpa) }), "Drive published.")}>Publish</Button></>}>
        <div className="space-y-3">
          <FormInput id="dr-co" label="Company Name" required value={driveForm.companyName} onChange={(e) => setDriveForm((p) => ({ ...p, companyName: e.target.value }))} />
          <FormInput id="dr-rl" label="Job Role" required value={driveForm.jobRole} onChange={(e) => setDriveForm((p) => ({ ...p, jobRole: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput id="dr-pk" type="number" step="0.1" label="Package (LPA)" value={driveForm.packageLpa} onChange={(e) => setDriveForm((p) => ({ ...p, packageLpa: e.target.value }))} />
            <FormInput id="dr-cg" type="number" step="0.1" label="Min CGPA" value={driveForm.eligibilityCgpa} onChange={(e) => setDriveForm((p) => ({ ...p, eligibilityCgpa: e.target.value }))} />
            <FormInput id="dr-dt" type="date" label="Drive Date" value={driveForm.driveDate} onChange={(e) => setDriveForm((p) => ({ ...p, driveDate: e.target.value }))} />
          </div>
        </div>
      </Modal>

      <Modal open={modalType === "room"} onClose={() => setModalType(null)} title="Add Hostel Room" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => createHostelRoom({ ...roomForm, capacity: Number(roomForm.capacity), monthlyFee: Number(roomForm.monthlyFee) }), "Room added.")}>Save</Button></>}>
        <div className="space-y-3">
          <FormInput id="hr-n" label="Hostel Name" value={roomForm.hostelName} onChange={(e) => setRoomForm((p) => ({ ...p, hostelName: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-3">
            <FormInput id="hr-r" label="Room #" value={roomForm.roomNumber} onChange={(e) => setRoomForm((p) => ({ ...p, roomNumber: e.target.value }))} />
            <FormSelect id="hr-t" label="Type" value={roomForm.roomType} onChange={(e) => setRoomForm((p) => ({ ...p, roomType: e.target.value }))} options={["single", "double", "triple", "dormitory"]} />
            <FormInput id="hr-c" type="number" label="Capacity" value={roomForm.capacity} onChange={(e) => setRoomForm((p) => ({ ...p, capacity: e.target.value }))} />
          </div>
          <FormInput id="hr-f" type="number" label="Monthly Fee (INR)" value={roomForm.monthlyFee} onChange={(e) => setRoomForm((p) => ({ ...p, monthlyFee: e.target.value }))} />
        </div>
      </Modal>

      <Modal open={modalType === "allocHostel"} onClose={() => setModalType(null)} title="Allocate Hostel Room" size="sm" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => allocateHostel({ roomId: Number(allocHostelForm.roomId), studentId: Number(allocHostelForm.studentId) }), "Hostel allocated.")}>Allocate</Button></>}>
        <div className="space-y-3">
          <FormSelect id="ah-r" label="Room" value={allocHostelForm.roomId} onChange={(e) => setAllocHostelForm((p) => ({ ...p, roomId: e.target.value }))} options={(hostels.rooms || []).map((r) => ({ value: String(r.id), label: `${r.hostelName} #${r.roomNumber}` }))} />
          <FormSelect id="ah-s" label="Student" value={allocHostelForm.studentId} onChange={(e) => setAllocHostelForm((p) => ({ ...p, studentId: e.target.value }))} options={students.map((s) => ({ value: String(s.id), label: `${s.fullName} (${s.rollNumber})` }))} />
        </div>
      </Modal>

      <Modal open={modalType === "route"} onClose={() => setModalType(null)} title="Add Transport Route" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => createTransportRoute({ ...routeForm, monthlyFee: Number(routeForm.monthlyFee) }), "Route created.")}>Save</Button></>}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="tr-c" label="Route Code" value={routeForm.routeCode} onChange={(e) => setRouteForm((p) => ({ ...p, routeCode: e.target.value }))} />
            <FormInput id="tr-v" label="Vehicle #" value={routeForm.vehicleNumber} onChange={(e) => setRouteForm((p) => ({ ...p, vehicleNumber: e.target.value }))} />
          </div>
          <FormInput id="tr-n" label="Route Name" value={routeForm.routeName} onChange={(e) => setRouteForm((p) => ({ ...p, routeName: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="tr-d" label="Driver Name" value={routeForm.driverName} onChange={(e) => setRouteForm((p) => ({ ...p, driverName: e.target.value }))} />
            <FormInput id="tr-f" type="number" label="Monthly Fee" value={routeForm.monthlyFee} onChange={(e) => setRouteForm((p) => ({ ...p, monthlyFee: e.target.value }))} />
          </div>
        </div>
      </Modal>

      <Modal open={modalType === "allocTrans"} onClose={() => setModalType(null)} title="Assign Bus Pass" size="sm" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => allocateTransport({ routeId: Number(allocTransForm.routeId), studentId: Number(allocTransForm.studentId), pickupStop: allocTransForm.pickupStop }), "Bus pass assigned.")}>Assign</Button></>}>
        <div className="space-y-3">
          <FormSelect id="at-r" label="Route" value={allocTransForm.routeId} onChange={(e) => setAllocTransForm((p) => ({ ...p, routeId: e.target.value }))} options={(transport.routes || []).map((r) => ({ value: String(r.id), label: `${r.routeCode} — ${r.routeName}` }))} />
          <FormSelect id="at-s" label="Student" value={allocTransForm.studentId} onChange={(e) => setAllocTransForm((p) => ({ ...p, studentId: e.target.value }))} options={students.map((s) => ({ value: String(s.id), label: `${s.fullName} (${s.rollNumber})` }))} />
          <FormInput id="at-p" label="Pickup Stop" value={allocTransForm.pickupStop} onChange={(e) => setAllocTransForm((p) => ({ ...p, pickupStop: e.target.value }))} />
        </div>
      </Modal>

      <Modal open={modalType === "event"} onClose={() => setModalType(null)} title="Create Event" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => createEvent(eventForm), "Event created.")}>Save</Button></>}>
        <div className="space-y-3">
          <FormInput id="ev-t" label="Event Title" required value={eventForm.title} onChange={(e) => setEventForm((p) => ({ ...p, title: e.target.value }))} />
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="ev-cat" label="Event Type" value={eventForm.eventType} onChange={(e) => setEventForm((p) => ({ ...p, eventType: e.target.value }))} />
            <FormInput id="ev-ven" label="Venue" value={eventForm.venue} onChange={(e) => setEventForm((p) => ({ ...p, venue: e.target.value }))} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="ev-st" label="Start (YYYY-MM-DD HH:MM:SS)" value={eventForm.startDatetime} onChange={(e) => setEventForm((p) => ({ ...p, startDatetime: e.target.value }))} />
            <FormInput id="ev-et" label="End (YYYY-MM-DD HH:MM:SS)" value={eventForm.endDatetime} onChange={(e) => setEventForm((p) => ({ ...p, endDatetime: e.target.value }))} />
          </div>
        </div>
      </Modal>

      <Modal open={modalType === "complaint"} onClose={() => setModalType(null)} title="Submit Complaint / Feedback" footer={<><Button variant="outline" onClick={() => setModalType(null)}>Cancel</Button><Button variant="primary" loading={saving} onClick={() => runAction(() => submitComplaint(compForm), "Complaint submitted.")}>Submit</Button></>}>
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <FormInput id="cm-cat" label="Category" value={compForm.category} onChange={(e) => setCompForm((p) => ({ ...p, category: e.target.value }))} />
            <FormSelect id="cm-pri" label="Priority" value={compForm.priority} onChange={(e) => setCompForm((p) => ({ ...p, priority: e.target.value }))} options={["low", "medium", "high", "urgent"]} />
          </div>
          <FormInput id="cm-sub" label="Subject" required value={compForm.subject} onChange={(e) => setCompForm((p) => ({ ...p, subject: e.target.value }))} />
          <FormTextarea id="cm-desc" label="Description" required value={compForm.description} onChange={(e) => setCompForm((p) => ({ ...p, description: e.target.value }))} />
        </div>
      </Modal>
    </div>
  );
}
