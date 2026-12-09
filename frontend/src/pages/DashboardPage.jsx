import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FolderKanban,
  Gauge,
  Network
} from "lucide-react";
import { Navigate, useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { getOpportunityDisplayStatus, isArchivedOpportunity } from "../data/opportunitiesApi";
import { useDeliveryProjects } from "../data/useDeliveryProjects";
import { usePotentialBenefits } from "../data/usePotentialBenefits";
import { useOpportunities } from "../data/useOpportunities";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  PriorityBadge,
  StatCard,
  StatusBadge,
  TableAction,
  formatCurrency
} from "../components/ui";
function useRecordedBenefits() {
  const recorded = usePotentialBenefits();
  return {
    ...recorded,
    hours: recorded.loading || recorded.error ? null : recorded.hours,
    savings: recorded.loading || recorded.error ? null : recorded.savings
  };
}

function ManagerDashboard() {
  const { currentUser, opportunities: samples } = useApp();
  const navigate = useNavigate();
  const liveManager = currentUser.role === "Digital Project Manager";
  const live = useOpportunities(liveManager ? currentUser.email : null, "all");
  const delivery = useDeliveryProjects();
  if (live.loading) return <div role="status"><EmptyState title="Loading opportunities…" /></div>;
  if (live.error) return <div role="alert">
      <EmptyState title="Could not load opportunities" text={live.error.message} action={<Button onClick={live.retry}>Try again</Button>} />
    </div>;
  const opportunities = liveManager ? live.data : samples;
  const underReview = opportunities.filter((item) => item.status === "Under Review").length;
  const projects = delivery.data ?? [];
  const activeProjects = projects.filter((item) => item.status !== "Completed");
  const openSubmissions = opportunities.filter((item) => !isArchivedOpportunity(item));
  const recentSubmissions = openSubmissions.slice(0, 5);
  const moreSubmissions = openSubmissions.length - recentSubmissions.length;
  return <>
      <PageHeader
    title="Management Dashboard"
    actions={<Button onClick={() => navigate("/opportunities")}>
            Review opportunities <ArrowRight size={16} />
          </Button>}
  />
      <div className="stats-grid four">
        <StatCard
    label="Total opportunities"
    value={opportunities.length}
    detail="All opportunity records"
    icon={Network}
    tone="blue"
  />
        <StatCard
    label="Under Review"
    value={underReview}
    detail="Waiting for a decision"
    icon={Clock3}
    tone="amber"
  />
        <StatCard
    label="Active projects"
    value={delivery.loading || delivery.error ? "—" : activeProjects.length}
    detail="Projects awaiting completion"
    icon={FolderKanban}
    tone="violet"
  />
        <StatCard
    label="Completed projects"
    value={delivery.loading || delivery.error ? "—" : projects.filter((item) => item.status === "Completed").length}
    detail="Marked completed"
    icon={CheckCircle2}
    tone="green"
  />
      </div>
      <div className="dashboard-grid">
        <Card className="span-2">
          <div className="card-header">
            <div>
              <h2>Recent submissions</h2>
              <p>Latest opportunities from across LSBU</p>
            </div>
            <button
    className="text-button"
    onClick={() => navigate("/opportunities")}
  >
              View all <ArrowRight size={15} />
            </button>
          </div>
          <div className="table-wrap fit-table">
            <table>
              <thead>
                <tr>
                  <th>Opportunity</th>
                  <th>Department</th>
                  <th>Date</th>
                  <th>Priority</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {recentSubmissions.map((item) => <tr
    key={item.id}
    onClick={() => navigate(`/opportunities/${item.id}`)}
  >
                    <td>
                      <div className="title-cell">
                        <strong>{item.title}</strong>
                        <span>{item.id}</span>
                      </div>
                    </td>
                    <td>{item.department}</td>
                    <td>{item.submittedDate}</td>
                    <td>
                      <PriorityBadge priority={item.priority} />
                    </td>
                    <td>
                      <StatusBadge status={getOpportunityDisplayStatus(item)} />
                    </td>
                    <td>
                      <TableAction />
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>
          {moreSubmissions > 0 && <p className="list-foot">
              {moreSubmissions} more {moreSubmissions === 1 ? "opportunity is" : "opportunities are"} in All Opportunities.
            </p>}
        </Card>
      </div>
    </>;
}

function EngineerDashboard() {
  const { currentUser } = useApp();
  const navigate = useNavigate();
  const delivery = useDeliveryProjects();
  const recorded = useRecordedBenefits();
  if (delivery.loading) return <div role="status"><EmptyState title="Loading projects…" /></div>;
  if (delivery.error) return <div role="alert">
    <EmptyState title="Could not load projects" text={delivery.error.message} action={<Button onClick={delivery.retry}>Try again</Button>} />
  </div>;
  const projects = delivery.isLive
    ? delivery.data.filter((project) => project.assignee?.id === currentUser.id)
    : delivery.data;
  const countStatus = (status) => projects.filter((item) => item.status === status).length;
  return <>
      <PageHeader
    title="Delivery Dashboard"
    subtitle="Projects you have assigned to yourself."
    actions={<Button onClick={() => navigate("/pipeline")}>
            Open Project Delivery <ArrowRight size={16} />
          </Button>}
  />
      <div className="stats-grid four">
        <StatCard
    label={delivery.isLive ? "Not Started" : "Approved"}
    value={countStatus(delivery.isLive ? "Not Started" : "Approved")}
    detail="Awaiting delivery"
    icon={BriefcaseBusiness}
    tone="blue"
  />
        <StatCard
    label={delivery.isLive ? "Testing" : "Planned"}
    value={countStatus(delivery.isLive ? "Testing" : "Planned")}
    icon={CalendarDays}
    tone="amber"
  />
        <StatCard
    label="In Progress"
    value={countStatus("In Progress")}
    icon={Gauge}
    tone="violet"
  />
        <StatCard
    label="Completed"
    value={countStatus("Completed")}
    icon={CheckCircle2}
    tone="green"
  />
      </div>
      <div className="dashboard-grid">
        <Card className="span-2">
          <div className="card-header">
            <div>
              <h2>Project Delivery</h2>
              <p>Your assigned projects</p>
            </div>
            <button
    className="text-button"
    onClick={() => navigate("/pipeline")}
  >
              View all <ArrowRight size={15} />
            </button>
          </div>
          <div className="table-wrap fit-table">
            <table>
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Department</th>
                  <th>Target date</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {projects.filter((project) => project.status !== "Completed").length === 0 && <tr>
                  <td colSpan={5}>No active projects. Completed projects are in History.</td>
                </tr>}
                {projects.filter((project) => project.status !== "Completed").map((project) => <tr
    key={project.id}
    onClick={() => navigate(`/projects/${project.id}`)}
  >
                    <td>
                      <div className="title-cell">
                        <strong>{project.title}</strong>
                        <span>{project.id}</span>
                      </div>
                    </td>
                    <td>{project.department}</td>
                    <td>{project.targetDate}</td>
                    <td>
                      <StatusBadge status={project.status} />
                    </td>
                    <td>
                      <TableAction />
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>
          {countStatus("Completed") > 0 && <p className="benefit-note">Completed projects are in History.</p>}
        </Card>
        <Card className="benefit-summary">
          <div className="card-header">
            <div>
              <h2>Potential benefits</h2>
              <p>Estimates from opportunity descriptions, not measured results</p>
            </div>
          </div>
          {recorded.loading && <p role="status">Loading benefits…</p>}
          {recorded.error && <div role="alert">
            <EmptyState title="Could not load benefits" text={recorded.error.message} action={<Button onClick={recorded.retry}>Try again</Button>} />
          </div>}
          {!recorded.loading && !recorded.error && <>
            {recorded.hours > 0 && <div className="benefit-highlight">
              <Clock3 size={20} />
              <div>
                <strong>{recorded.hours} hours/month</strong>
                <span>potential time saved</span>
              </div>
            </div>}
            {recorded.savings > 0 && <div className="benefit-highlight">
              <BarChart3 size={20} />
              <div>
                <strong>{formatCurrency(recorded.savings)}/year</strong>
                <span>potential financial savings</span>
              </div>
            </div>}
            {recorded.hours === 0 && recorded.savings === 0 && <p className="benefit-note">
              {recorded.reviews.filter((item) => item.recommendation === "worth_pursuing").length} worth pursuing. Hours and savings appear when an opportunity states them.
            </p>}
          </>}
          <Button variant="secondary" onClick={() => navigate("/benefits")}>
            View benefits
          </Button>
        </Card>
      </div>
    </>;
}

export function DashboardPage() {
  const { role } = useApp();
  if (role === "Staff") return <Navigate to="/opportunities" replace />;
  if (role === "AI Foundry Engineer") return <EngineerDashboard />;
  return <ManagerDashboard />;
}
