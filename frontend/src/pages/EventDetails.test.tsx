import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

import EventDetails from "./EventDetails";
import {
  getEvent,
  getTickets,
  purchaseTicket,
} from "../api/client";

vi.mock("../api/client", () => ({
  getEvent: vi.fn(),
  getTickets: vi.fn(),
  purchaseTicket: vi.fn(),
}));

const mockEvent = {
  id: 10,
  name: "Test Concert",
  event_type: "concert",
  event_date: "2027-05-20T19:00:00-04:00",
  venue: {
    id: 2,
    name: "Test Arena",
    city: "Toronto",
    province: "Ontario",
  },
};

const mockTickets = {
  page: 1,
  page_size: 20,
  total: 1,
  total_pages: 1,
  tickets: [
    {
      listing_id: 100,
      section: "Section 101",
      row: 3,
      seat: 8,
      price: 150,
    },
  ],
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/events/10"]}>
      <Routes>
        <Route
          path="/events/:eventId"
          element={<EventDetails />}
        />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();

  vi.mocked(getEvent).mockResolvedValue(mockEvent);
  vi.mocked(getTickets).mockResolvedValue(mockTickets);
});

describe("EventDetails", () => {
  it("displays event details and tickets", async () => {
    renderPage();

    expect(
      await screen.findByRole("heading", {
        name: "Test Concert",
      })
    ).toBeInTheDocument();

    expect(screen.getByText("Test Arena, Toronto"))
      .toBeInTheDocument();

    expect(screen.getByText("$150.00"))
      .toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: "Buy Ticket" })
    ).toBeInTheDocument();
  });

  it("allows the user to cancel a purchase", async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(
      await screen.findByRole("button", {
        name: "Buy Ticket",
      })
    );

    expect(
      screen.getByRole("heading", {
        name: "Confirm Purchase",
      })
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Cancel" })
    );

    expect(
      screen.queryByRole("heading", {
        name: "Confirm Purchase",
      })
    ).not.toBeInTheDocument();

    expect(purchaseTicket).not.toHaveBeenCalled();
  });

  it("completes a successful purchase", async () => {
    const user = userEvent.setup();

    vi.mocked(purchaseTicket).mockResolvedValue({
      message: "Ticket purchased successfully",
      order_id: 500,
    });

    vi.mocked(getTickets)
      .mockResolvedValueOnce(mockTickets)
      .mockResolvedValueOnce({
        ...mockTickets,
        total: 0,
        total_pages: 0,
        tickets: [],
      });

    renderPage();

    await user.click(
      await screen.findByRole("button", {
        name: "Buy Ticket",
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: "Confirm Purchase",
      })
    );

    expect(
      await screen.findByText(/Order #500/)
    ).toBeInTheDocument();

    expect(purchaseTicket).toHaveBeenCalledWith(100, 1);

    expect(
      await screen.findByText("No tickets available.")
    ).toBeInTheDocument();
  });

  it("displays an error when a purchase fails", async () => {
    const user = userEvent.setup();

    vi.mocked(purchaseTicket).mockRejectedValue(
      new Error("Ticket is unavailable")
    );

    renderPage();

    await user.click(
      await screen.findByRole("button", {
        name: "Buy Ticket",
      })
    );

    await user.click(
      screen.getByRole("button", {
        name: "Confirm Purchase",
      })
    );

    expect(
      await screen.findByRole("alert")
    ).toHaveTextContent("Ticket is unavailable");
  });
});