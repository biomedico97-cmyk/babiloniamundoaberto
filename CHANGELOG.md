# Changelog

All notable changes to the Babilônia project will be documented in this file.

## 5.5 - MISSÕES

### Added
- Mission system with integrated objectives and HUD display
- Mission 1: Explorar Babilônia (collect artifacts, solve Ishtar puzzle, report to Archaeologist NPC)
- Mission 2: Desafio do Templo (navigate secret corridors, disarm traps, defeat temple guardian, return artifact)
- First Mission: Introdução ao jogo (collect 5 coins, move to city)
- Mission progress saved in game save file
- Objective tracking in HUD (#objective element)
- Mission rewards (experience points and items)

### Changed
- Updated HUD to display current mission objective
- Modified save/load system to include mission state
- Mission objectives now advance through gameplay interactions

### Fixed
- Mission system integrates with existing NPC dialogue and interaction systems
- Mission progress persists across game sessions via localStorage
