class ParticipantsEventHandler extends SidepanelEventHandler {

  handleStreamDeckEvent = (message) => {
    const eventName = message && message.event;
    if (["toggleParticipants", "toggleparticipants", "toggleParticipant", "togglePeople", "toggleAttendees"].includes(eventName)) {
      this._toggleSidepanel(1);
    }
  }

}
