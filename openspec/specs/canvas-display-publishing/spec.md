# Canvas Display Publishing

A per-screen library of canvas designs with exactly one live design per screen, a clear
draft/publish/live separation, and backward-compatible TV rendering that falls back to the
existing section config when no canvas design is live.

## Requirements

### Requirement: Open an existing screen's live design in the editor
The system SHALL let a user open the canvas design a TV screen is currently showing and edit
it.

#### Scenario: Open a known screen
- **WHEN** a user chooses an existing screen (e.g. `tv-noodles`) to edit
- **THEN** the editor loads that screen's current design as a draft
- **AND** the loaded design renders identically to what the screen shows

#### Scenario: Screen with no canvas design yet
- **WHEN** a user opens a screen that has never had a canvas design
- **THEN** the editor starts from that screen's current content (its published section config
  or built-in default) converted to an editable document

### Requirement: A per-screen library of prepared designs
The system SHALL allow each screen to hold multiple prepared designs, with at most one marked
live at any time.

#### Scenario: Create an additional design for a screen
- **WHEN** a user creates a new design for a screen that already has one
- **THEN** the new design is added to that screen's library
- **AND** the currently live design is unaffected

#### Scenario: Create a brand-new screen
- **WHEN** a user creates a design under a new screen slug
- **THEN** a new screen channel is created holding that design
- **AND** it does not affect any existing screen

#### Scenario: Exactly one live design per screen
- **WHEN** a user sets a design as live for a screen
- **THEN** that design becomes the screen's single live design
- **AND** any previously live design for that screen is no longer live

### Requirement: Drafts do not affect the live screen
The system SHALL keep editing and saving a draft isolated from what a screen displays until
the design is explicitly published and made live.

#### Scenario: Saving a draft leaves the screen unchanged
- **WHEN** a user edits and saves a draft for a screen's design
- **THEN** the live screen continues showing the previously live design
- **AND** the draft is preserved for later editing

#### Scenario: Publishing then toggling live updates the screen
- **WHEN** a user publishes a design and toggles it live for its screen
- **THEN** the screen renders that design
- **AND** the swap requires no change to any other design

### Requirement: Live-design toggle is separate from the standby switch
The system SHALL keep the choice of which design is live independent from the existing
standby on/off switch that blanks a screen to the brand logo.

#### Scenario: Standby off still selects a design
- **WHEN** a screen's standby switch is on (showing content) and a user toggles a different
  design live
- **THEN** the screen shows the newly live design

#### Scenario: Standby overrides design selection
- **WHEN** a screen's standby switch is set to off (standby)
- **THEN** the screen shows the standby logo regardless of which design is live
- **AND** the live-design selection is retained for when standby is turned back on

### Requirement: Schedule-ready activation model
The system SHALL store an optional future activation time on a screen channel so that
scheduled design swaps can be added later without changing the data model.

#### Scenario: Activation time is recorded but manual toggle wins for now
- **WHEN** a user records a future activation time for a design
- **THEN** the time is stored on the screen channel
- **AND** the currently live design is still determined by the explicit live selection until
  a scheduler is introduced

### Requirement: Backward-compatible TV rendering
The TV render path SHALL render a screen's live canvas design when one exists and otherwise
SHALL render exactly as it does today.

#### Scenario: Screen with a live canvas design
- **WHEN** a screen has a live, published canvas design
- **THEN** the TV renders that document through the shared locked page

#### Scenario: Screen without a live canvas design
- **WHEN** a screen has no live canvas design
- **THEN** the TV renders its published section config, or its built-in default, exactly as
  before this change
