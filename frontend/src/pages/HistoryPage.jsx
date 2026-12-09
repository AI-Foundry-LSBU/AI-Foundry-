import { useNavigate } from "react-router-dom";
import { useApp } from "../context/AppContext";
import { useOpportunities } from "../data/useOpportunities";
import { useDeliveryProjects } from "../data/useDeliveryProjects";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  StatusBadge
} from "../components/ui";

export function HistoryPage() {
  const { role, currentUser } = useApp();
  const navigate = useNavigate();
  const isManager = role === "Digital Project Manager";
  const delivery = useDeliveryProjects();
  const opportunities = useOpportunities(isManager ? currentUser.email : null, "all");
  if (role === "Staff") return <EmptyState
    title="Access restricted"
    text="Project history is available to the AI Foundry team."
    action={<Button onClick={() => navigate("/opportunities")}>My Opportunities</Button>}
  />;
  if (delivery.loading || (isManager && opportunities.loading)) return <div role="status"><EmptyState title="Loading history…" /></div>;
  const loadError = delivery.error ?? (isManager ? opportunities.error : null);
  if (loadError) return <div role="alert">
    <EmptyState title="Could not load history" text={loadError.message} action={<Button onClick={() => { delivery.retry(); opportunities.retry(); }}>Try again</Button>} />
  </div>;
  const completed = (delivery.data ?? []).filter((project) => project.status === "Completed");
  const rejected = isManager ? (opportunities.data ?? []).filter((item) => item.status === "Rejected") : [];
  const countLabel = [
    completed.length ? `${completed.length} completed ${completed.length === 1 ? "project" : "projects"}` : "",
    rejected.length ? `${rejected.length} rejected ${rejected.length === 1 ? "opportunity" : "opportunities"}` : "",
  ].filter(Boolean).join(" and ");
  return <>
    <PageHeader
      title="History"
      subtitle={isManager
        ? "Completed projects and rejected opportunities stay here. Their status cannot be changed."
        : "Completed projects stay here. Their status cannot be changed."}
    />
    {completed.length + rejected.length === 0 ? <EmptyState
      title={isManager ? "No history yet" : "No completed projects yet"}
      text={isManager
        ? "When a project is completed, or an opportunity is rejected, it leaves the active lists and appears here."
        : "When a project is marked Completed, it leaves Project Delivery and appears here."}
      action={<Button variant="secondary" onClick={() => navigate(isManager ? "/opportunities" : "/pipeline")}>{isManager ? "All Opportunities" : "Project Delivery"}</Button>}
    /> : <Card className="table-card">
      <div className="table-wrap fit-table">
        <table>
          <thead>
            <tr>
              <th>Record</th>
              <th>Department</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {completed.map((project) => <tr key={`project-${project.id}`} onClick={() => navigate(`/projects/${project.id}`)}>
              <td>
                <div className="title-cell">
                  <strong>{project.title}</strong>
                  <span>{project.id}</span>
                </div>
              </td>
              <td>{project.department}</td>
              <td>
                <StatusBadge status="Completed" />
              </td>
              <td>
                {isManager && <button
                  type="button"
                  className="text-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    navigate(`/opportunities/${project.opportunityId}`);
                  }}
                >
                  Opportunity history
                </button>}
              </td>
            </tr>)}
            {rejected.map((item) => <tr key={`opportunity-${item.id}`} onClick={() => navigate(`/opportunities/${item.id}`)}>
              <td>
                <div className="title-cell">
                  <strong>{item.title}</strong>
                  <span>{item.id}</span>
                </div>
              </td>
              <td>{item.department}</td>
              <td>
                <StatusBadge status="Rejected" />
              </td>
              <td />
            </tr>)}
          </tbody>
        </table>
      </div>
      <p className="list-foot">{countLabel}.</p>
    </Card>}
  </>;
}
