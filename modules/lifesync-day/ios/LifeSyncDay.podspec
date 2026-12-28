Pod::Spec.new do |s|
  s.name           = 'LifeSyncDay'
  s.version        = '1.0.0'
  s.summary        = 'The Today card on the iPhone lock screen'
  s.description    = 'Starts, updates and ends the Live Activity with the next habit.'
  s.license        = 'UNLICENSED'
  s.author         = 'LifeSync'
  s.homepage       = 'https://github.com'
  s.platforms      = { :ios => '15.1' }
  s.swift_version  = '5.9'
  s.source         = { :path => '.' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }

  s.source_files = '*.swift'
end
