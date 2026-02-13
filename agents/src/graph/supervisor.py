# 6 Agenten: Watchdog -> Scheduler -> Planner -> Field Technician -> Inventory -> Procurement -> END

from langgraph.graph import StateGraph, END
from .state import AgentState
from .watchdog import watchdog_node
from .scheduler import scheduler_node
from .planner import planner_node
from .field_technician import field_technician_node
from .inventory import inventory_node
from .procurement import procurement_node


def route_after_watchdog(state: AgentState) -> str:
    if state.get("reports"):
        return "scheduler"
    return "end"


def create_supervisor_graph():
    graph = StateGraph(AgentState)

    graph.add_node("watchdog", watchdog_node)
    graph.add_node("scheduler", scheduler_node)
    graph.add_node("planner", planner_node)
    graph.add_node("field_technician", field_technician_node)
    graph.add_node("inventory", inventory_node)
    graph.add_node("procurement", procurement_node)

    graph.set_entry_point("watchdog")
    graph.add_conditional_edges("watchdog", route_after_watchdog, {"scheduler": "scheduler", "end": END})
    graph.add_edge("scheduler", "planner")
    graph.add_edge("planner", "field_technician")
    graph.add_edge("field_technician", "inventory")
    graph.add_edge("inventory", "procurement")
    graph.add_edge("procurement", END)

    return graph.compile()
