"use client";
import { startTour } from "./tour-mount";

/** On a new member's Home: the tour, when they want it. */
export const TourLink = () => <button type="button" onClick={startTour} className="font-medium text-text underline underline-offset-4">Take a quick tour</button>;
