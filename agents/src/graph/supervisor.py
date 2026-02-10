# Mapping der ehemaligen n8n-Workflows auf LangGraph-Nodes:
# anomaly_trigger -> watchdog_node (Telemetrie scannen, Anomalie erkennen)
# case_analysis    -> watchdog_node (Report erstellen, Root-Cause)
# decision_loop    -> planner_node (Dringlichkeit, Team-Zuweisung)
# approval         -> planner_node (pending_approval / Human-in-the-Loop)
# repair_completion -> planner_node + Procurement (Plan ausführen, Teile bestellen)

from langgraph.graph import StateGraph, END
from .state import AgentState
from .watchdog import watchdog_node
from .planner import planner_node
from .procurement import procurement_node


def route_after_watchdog(state: AgentState) -> str:
    if state.get("reports"):
        return "planner"
    return "end"


def create_supervisor_graph():
    graph = StateGraph(AgentState)

    graph.add_node("watchdog", watchdog_node)
    graph.add_node("planner", planner_node)
    graph.add_node("procurement", procurement_node)

    graph.set_entry_point("watchdog")
    graph.add_conditional_edges("watchdog", route_after_watchdog, {"planner": "planner", "end": END})
    graph.add_edge("planner", "procurement")
    graph.add_edge("procurement", END)

    return graph.compile()
