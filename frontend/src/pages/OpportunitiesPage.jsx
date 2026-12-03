import { useState } from "react";
import {
  Filter,
  Search
} from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { getOpportunityDisplayStatus, saveOpportunityPriority } from "../data/opportunitiesApi";
import { departments, opportunityStatuses } from "../data/options";
import { claimDeliveryProject } from "../data/projectsApi";
import { useOpportunities } from "../data/useOpportunities";
import {
  Button,
  EmptyState,
  PriorityBadge,
  StatusBadge,
  TableAction
} from "../components/ui";

export function OpportunitiesPage() {
  const { currentUser, role, opportunities } = useApp();
  const navigate = useNavigate();
  const completedOnly = useLocation().pathname === "/completed";
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [department, setDepartment] = useState("All");
  const [priority, setPriority] = useState("All");
  const [assigning, setAssigning] = useState("");
  const [assignError, setAssignError] = useState("");
  const [priorityOverrides, setPriorityOverrides] = useState({});
  const [priorityError, setPriorityError] = useState("");
  const [savingPriority, setSavingPriority] = useState("");
  const isStaff = role === "Staff";
  const isEngineer = role === "AI Foundry Engineer";
  const isManager = role === "Digital Project Manager";
  const shownPriority = (item) => priorityOverrides[item.id] ?? item.priority;
  const useLiveList = isStaff || role === currentUser.role;
  const scope = isStaff ? "mine" : isEngineer ? "approved" : "all";
  const live = useOpportunities(useLiveList ? currentUser.email : null, scope);
  if (live.loading) return <div role="status"><EmptyState title="Loading opportunities…" /></div>;
  if (live.error) return <div role="alert">
      <EmptyState
        title={isStaff ? "Could not load your opportunities" : "Could not load opportunities"}
        text={live.error.message}
        action={<Button onClick={live.retry}>Try again</Button>}
      />
    </div>;

  const statusOptions = ["All", ...opportunityStatuses];
  if (useLiveList) statusOptions.push("In Progress", "Testing");
  if (completedOnly && !isStaff) return <Navigate to="/history" replace />;
  const scoped = (useLiveList ? live.data : opportunities.filter((item) => !isEngineer || item.status === "Approved"))
    .filter((item) => completedOnly
      ? getOpportunityDisplayStatus(item) === "Completed"
      : isStaff || getOpportunityDisplayStatus(item) !== "Completed");
  const departmentOptions = Array.from(new Set([
    ...departments, ...scoped.map((item) => item.department),
  ])).sort((a, b) => a.localeCompare(b));
  const searchText = search.trim().toLowerCase();
  const matchesSearch = (item) => !searchText || `${item.id} ${item.title} ${item.department} ${item.submittedBy ?? ""}`.toLowerCase().includes(searchText);
  const matchesDepartment = (item) => department === "All" || item.department === department;
  const matchesPriority = (item) => priority === "All" || shownPriority(item) === priority;
  const narrowed = scoped.filter(
    (item) => matchesSearch(item) && matchesDepartment(item) && matchesPriority(item)
  );
  const filtered = narrowed.filter(
    (item) => isEngineer || status === "All" || getOpportunityDisplayStatus(item) === status
  );
  const statusCount = (item) => narrowed.filter(
    (opportunity) => item === "All" || getOpportunityDisplayStatus(opportunity) === item
  ).length;
  const filtersActive = search !== "" || status !== "All" || department !== "All" || priority !== "All";
  const listFoot = (scoped.length > 0 || filtersActive) && <p className="list-foot">
      {filtered.length === scoped.length
        ? `${scoped.length} ${scoped.length === 1 ? "opportunity" : "opportunities"}`
        : `Showing ${filtered.length} of ${scoped.length}`}
    </p>;
  const resetFilters = () => {
    setSearch("");
    setStatus("All");
    setDepartment("All");
    setPriority("All");
  };
  return <div className="opportunity-workspace">
      <section className="opportunity-masthead">
        <div className="masthead-copy">
          <h1>
            {completedOnly ? "Completed" : isStaff ? "My Opportunities" : isEngineer ? "Approved Opportunities" : "All Opportunities"}
          </h1>
          <p>
            {completedOnly ? "Your opportunities that have been delivered. Their status cannot be changed." : isStaff ? "Your submitted opportunities, review decisions and delivery progress." : isEngineer ? "Assign an approved opportunity to yourself. It then appears in Project Delivery." : "Review, prioritise and progress opportunities from across LSBU."}
          </p>
        </div>
        <div className="masthead-ledger">
          {completedOnly ? <div>
              <strong>{scoped.length}</strong>
              <span>Completed opportunities</span>
            </div> : isEngineer ? <div>
              <strong>{scoped.length}</strong>
              <span>Approved opportunities</span>
            </div> : <>
              <div>
                <strong>{scoped.length}</strong>
                <span>{isStaff ? "Total submitted" : "Total opportunities"}</span>
              </div>
              <div>
                <strong>
                  {scoped.filter((item) => item.status === "Under Review").length}
                </strong>
                <span>Under Review</span>
              </div>
              <div>
                <strong>
                  {scoped.filter((item) => getOpportunityDisplayStatus(item) === "Approved").length}
                </strong>
                <span>Approved</span>
              </div>
            </>}
        </div>
      </section>

      <section className="opportunity-query">
        <label className="work-search">
          <Search size={16} />
          <input
    value={search}
    onChange={(event) => setSearch(event.target.value)}
    placeholder="Search title, department or ID"
  />
        </label>
        {!isEngineer && !completedOnly && <div className="status-tabs" aria-label="Filter by status">
          {statusOptions.map((item) => <button
    key={item}
    className={status === item ? "active" : ""}
    onClick={() => setStatus(item)}
  >
              {item}
              <span>{statusCount(item)}</span>
            </button>)}
        </div>}
        {!isStaff && <div className="query-selects">
            <Filter size={15} />
            <label>
              <span>Department</span>
              <select
    value={department}
    onChange={(event) => setDepartment(event.target.value)}
    aria-label="Department"
  >
                <option value="All">All departments</option>
                {departmentOptions.map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <label>
              <span>Priority</span>
              <select
    value={priority}
    onChange={(event) => setPriority(event.target.value)}
    aria-label="Priority"
  >
                <option value="All">All priorities</option>
                {["High", "Medium", "Low", "Not set"].map((item) => <option key={item}>{item}</option>)}
              </select>
            </label>
            <Button variant="secondary" disabled={!filtersActive} onClick={resetFilters}>
              Reset filters
            </Button>
          </div>}
      </section>

      {assignError && <p role="alert">{assignError}</p>}
      {priorityError && <p role="alert">{priorityError}</p>}
      {filtered.length ? <section className={`opportunity-worklist${isEngineer ? " engineer-worklist" : ""}${isManager ? " can-set-priority" : ""}`}>
          <div className="worklist-heading">
            <span>Status</span>
            <span>Opportunity</span>
            <span>{isStaff ? "Submitted" : "Owner"}</span>
            <span>Priority</span>
            <span>{isEngineer ? "Assignment" : ""}</span>
          </div>
          {filtered.map((item) => <div
    className="opportunity-row"
    key={item.id}
    role="link"
    tabIndex={0}
    onClick={() => navigate(`/opportunities/${item.id}`)}
    onKeyDown={(event) => {
      if (event.key === "Enter") navigate(`/opportunities/${item.id}`);
    }}
  >
              <span className="row-status">
                <StatusBadge status={getOpportunityDisplayStatus(item)} />
              </span>
              <span className="row-subject">
                <span className="mono">{item.id}</span>
                <strong>{item.title}</strong>
                <small>
                  {item.department} · {item.category}
                </small>
              </span>
              <span className="row-owner">
                <strong>
                  {isStaff ? item.submittedDate : item.submittedBy}
                </strong>
                <small>{isStaff ? item.department : item.submittedDate}</small>
              </span>
              {isManager && item.status !== "Approved" && item.status !== "Rejected" ? <span
                className="row-priority"
                onClick={(event) => event.stopPropagation()}
                onKeyDown={(event) => event.stopPropagation()}
              >
                <select
                  className={`priority-choice is-${shownPriority(item).toLowerCase().replaceAll(" ", "-")}`}
                  aria-label={`Priority for ${item.title}`}
                  value={shownPriority(item)}
                  disabled={savingPriority === item.id}
                  onChange={async (event) => {
                    const next = event.target.value;
                    if (next === "Not set" || next === shownPriority(item)) return;
                    const previous = shownPriority(item);
                    setPriorityOverrides((current) => ({ ...current, [item.id]: next }));
                    setPriorityError("");
                    setSavingPriority(item.id);
                    try {
                      await saveOpportunityPriority(currentUser.email, item.id, next);
                    } catch (error) {
                      setPriorityOverrides((current) => ({ ...current, [item.id]: previous }));
                      setPriorityError(error.message);
                    } finally {
                      setSavingPriority("");
                    }
                  }}
                >
                  {shownPriority(item) === "Not set" && <option value="Not set">Not set</option>}
                  {["High", "Medium", "Low"].map((level) => <option key={level}>{level}</option>)}
                </select>
              </span> : <PriorityBadge priority={item.priority} />}
              {isEngineer ? <span onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                {item.assignee?.id === currentUser.id
                  ? <strong>Assigned to you</strong>
                  : item.assignee
                    ? <span>Assigned to {item.assignee.name}</span>
                    : <Button
                      disabled={!item.projectId || assigning === item.id}
                      onClick={async (event) => {
                        event.stopPropagation();
                        setAssignError("");
                        setAssigning(item.id);
                        try {
                          await claimDeliveryProject(currentUser.email, item.projectId);
                          live.retry();
                        } catch (error) {
                          setAssignError(error.message);
                        } finally {
                          setAssigning("");
                        }
                      }}
                    >{assigning === item.id ? "Assigning…" : "Assign to me"}</Button>}
              </span> : <TableAction children="Open" />}
            </div>)}
          {listFoot}
        </section> : <div className="worklist-empty">
          <EmptyState
    title={completedOnly && !scoped.length ? "No completed opportunities yet" : useLiveList && !scoped.length ? (isEngineer ? "No approved opportunities yet" : "No opportunities yet") : "No opportunities in this view"}
    text={completedOnly && !scoped.length ? "An opportunity appears here once its delivery is completed." : useLiveList && !scoped.length ? (isStaff ? "Submit an opportunity and it will appear here." : isEngineer ? "Opportunities appear here once a manager approves them." : "Submitted opportunities will appear here.") : "Adjust the search or filters to return to the opportunity queue."}
  />
          {listFoot}
        </div>}
    </div>;
}
