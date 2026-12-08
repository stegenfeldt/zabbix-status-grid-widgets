# ADR 0006 — Use an existing Zabbix development instance

Status: Accepted
Date: 2026-12-07
Supersedes: ADR 0002's repository-managed compose and Makefile setup

The appliance compose file and its Makefile no longer reflect the development
environment. The repository does not provide a Zabbix instance; developers use
an existing Zabbix 7.4 frontend for integration testing. This decision does
not change any external organizational container policy.
