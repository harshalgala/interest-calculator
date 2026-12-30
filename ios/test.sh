#!/bin/bash
# Runs the built tests on a simulated iPhone or iPad:   bash test.sh "iPhone 17" iphone [xcodebuild options]
# The results go to build/iphone.xcresult.
#
# GitHub's Macs can be so busy that Apple's own screens take half a minute to open, so what fails gets a second try.
# A real fault fails twice. (Xcode's own -retry-tests-on-failure is accepted here, but doesn't try again.)
device=$1 name=$2
shift 2
run() {
  rm -rf "build/$name.xcresult"
  xcodebuild test-without-building -project LoanCalculator.xcodeproj -scheme LoanCalculator -derivedDataPath build \
    -destination "platform=iOS Simulator,name=$device" -resultBundlePath "build/$name.xcresult" "$@"
}
run "$@" && exit
echo "::warning::The tests \"$name\" failed and get a second try. The log says why."
rm -rf "build/$name-first-try.xcresult"
[ ! -d "build/$name.xcresult" ] || mv "build/$name.xcresult" "build/$name-first-try.xcresult"
run "$@"
