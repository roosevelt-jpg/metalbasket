# Golden Windows host image for MetalBasket hosted terminals (Session 20 scaffold).
# Not built in this Linux cloud environment — run on a Windows-capable Packer builder.
# HOSTED_PLAN_ENABLED stays false until legal sign-off.

packer {
  required_plugins {
    # Choose the plugin that matches your cloud (amazon, azure, googlecompute, qemu, …).
  }
}

variable "region" {
  type    = string
  default = "eu-central-1"
}

source "null" "scaffold" {
  communicator = "none"
}

build {
  name    = "metalbasket-host-golden"
  sources = ["source.null.scaffold"]

  provisioner "shell-local" {
    inline = [
      "echo 'Replace null source with a Windows Server 2022 builder.'",
      "echo 'Then run infra/packer/scripts/setup-golden.ps1 inside the guest.'",
    ]
  }

  post-processor "manifest" {
    output = "manifest-scaffold.json"
  }
}
