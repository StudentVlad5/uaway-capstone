async function acceptOfferAtomically({
  requestId,
  specialistId,
  offerTokenJti = null,
  responseChannel,
}) {
  const now = new Date();
  const attemptMatch = {
    specialist: specialistId,
    outcome: "pending",
    ...(offerTokenJti && { offerTokenJti }),
  };

  const updated = await ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: "searching",
      currentOfferSpecialist: specialistId,
      dispatchHistory: { $elemMatch: attemptMatch },
    },
    {
      $set: {
        status: "accepted",
        assignedSpecialist: specialistId,
        currentOfferSpecialist: null,
        currentOfferExpiresAt: null,
        acceptedAt: now,
        "dispatchHistory.$.outcome": "accepted",
        "dispatchHistory.$.respondedAt": now,
        "dispatchHistory.$.responseChannel": responseChannel,
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new ServiceError(
      409,
      "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
      "This offer has already been answered, cancelled, or expired",
    );
  }

  return updated;
}

async function declineOfferAtomically({
  requestId,
  specialistId,
  offerTokenJti = null,
  responseChannel,
  declineReasonCode,
  declineReason,
}) {
  const now = new Date();
  const attemptMatch = {
    specialist: specialistId,
    outcome: "pending",
    ...(offerTokenJti && { offerTokenJti }),
  };

  const updated = await ServiceRequest.findOneAndUpdate(
    {
      _id: requestId,
      status: "searching",
      currentOfferSpecialist: specialistId,
      dispatchHistory: { $elemMatch: attemptMatch },
    },
    {
      $set: {
        currentOfferSpecialist: null,
        currentOfferExpiresAt: null,
        "dispatchHistory.$.outcome": "declined",
        "dispatchHistory.$.respondedAt": now,
        "dispatchHistory.$.responseChannel": responseChannel,
        "dispatchHistory.$.declineReasonCode": declineReasonCode,
        "dispatchHistory.$.declineReason": declineReason,
      },
    },
    { new: true },
  );

  if (!updated) {
    throw new ServiceError(
      409,
      "OFFER_ALREADY_ANSWERED_OR_EXPIRED",
      "This offer has already been answered, cancelled, or expired",
    );
  }

  return updated;
}
